package com.anonymous.foncierterrain

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.util.Log
import androidx.core.content.ContextCompat
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.UUID
import kotlin.concurrent.thread

/**
 * Pont Bluetooth SPP -> NMEA pour récepteurs GNSS RTK, toutes marques
 * (Spectra, CHCNAV, Trimble, Stonex, South, Emlid, Tersus, u-blox...).
 *
 * Lit le flux NMEA 0183 du récepteur appairé et le confie à
 * [AnalyseurNmeaGnss], qui reconnaît les trames de position standard (GGA,
 * GNS, RMC) et propriétaires ($PASHR,POS Ashtech/Spectra, $PTNL,GGK Trimble),
 * ainsi que GST / GSA / GSV / VTG / ZDA. Chaque fix est émis vers JavaScript
 * via "onGnssFix" avec tous les champs décodés ; obtenirDonneesRecepteur()
 * renvoie l'ensemble des données et la dernière trame brute de chaque type.
 * L'événement "onEtatPontRtk" notifie les changements d'état de connexion.
 */
class NmeaBridgeModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val NOM_MODULE = "NmeaBridge"
        private const val TAG = "BMR-NMEA"
        private val UUID_SPP: UUID =
            UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
    }

    /**
     * Socket de la session en cours, y compris pendant la tentative de
     * connexion : deconnecterInterne() peut ainsi interrompre un connect()
     * bloquant. Lu et écrit uniquement sous [verrou].
     */
    private var socketBluetooth: BluetoothSocket? = null
    private var filBluetooth: Thread? = null

    /**
     * Numéro de session : incrémenté à chaque connexion et déconnexion. Un fil
     * de lecture dont la session n'est plus la courante se tait (aucun
     * changement d'état, aucun fix émis) et ne touche pas au socket d'une
     * autre session.
     */
    private val verrou = Any()
    @Volatile private var session = 0

    /** Analyseur de la session en cours (recréé à chaque connexion). */
    @Volatile private var analyseur = AnalyseurNmeaGnss()
    @Volatile private var compteurLignes: Int = 0
    @Volatile private var compteurOctets: Int = 0
    @Volatile private var dernierDiagnosticMs: Long = 0L
    @Volatile private var dernierSansPositionMs: Long = 0L
    @Volatile private var methodeConnexion: String? = null
    @Volatile private var statut: String = "inactif"
    @Volatile private var nomAppareil: String? = null
    @Volatile private var adresseAppareil: String? = null

    // Recherche Bluetooth : recepteur des diffusions systeme (appareil trouve,
    // fin de recherche, changement d'appairage) et appairages en attente.
    private var recepteurBluetooth: BroadcastReceiver? = null
    // Écrite depuis le fil des modules JS, lue depuis le fil principal
    // (diffusions Bluetooth) : map concurrente.
    private val appairagesEnAttente = ConcurrentHashMap<String, Promise>()

    override fun getName(): String = NOM_MODULE

    // ------------------------------------------------------------------
    // API exposée à JavaScript
    // ------------------------------------------------------------------

    @ReactMethod
    fun listerAppareilsAppaires(promesse: Promise) {
        try {
            val adaptateur = obtenirAdaptateur()
                ?: throw IllegalStateException("Bluetooth indisponible sur cet appareil.")
            if (!adaptateur.isEnabled) {
                throw IllegalStateException("Bluetooth désactivé. Activez-le puis réessayez.")
            }
            val resultat = Arguments.createArray()
            adaptateur.bondedDevices
                .sortedBy { it.name ?: it.address }
                .forEach { appareil -> resultat.pushMap(decrireAppareil(appareil, null)) }
            promesse.resolve(resultat)
        } catch (erreur: SecurityException) {
            promesse.reject(
                "PERMISSION_BLUETOOTH",
                "Permission Bluetooth refusée. Autorisez les appareils à proximité.",
                erreur,
            )
        } catch (erreur: Exception) {
            promesse.reject("BLUETOOTH_LISTE", erreur.message, erreur)
        }
    }

    /**
     * Lance une vraie recherche Bluetooth (appareils non appairés compris).
     * Chaque appareil trouvé est émis via "onAppareilBluetoothTrouve", la fin
     * de la recherche (environ 12 s) via "onRechercheBluetoothTerminee".
     */
    @ReactMethod
    fun rechercherAppareils(promesse: Promise) {
        try {
            val adaptateur = obtenirAdaptateur()
                ?: throw IllegalStateException("Bluetooth indisponible sur cet appareil.")
            if (!adaptateur.isEnabled) {
                throw IllegalStateException("Bluetooth désactivé. Activez-le puis réessayez.")
            }
            enregistrerRecepteurBluetooth()
            if (adaptateur.isDiscovering) adaptateur.cancelDiscovery()
            if (!adaptateur.startDiscovery()) {
                throw IllegalStateException(
                    "Recherche Bluetooth impossible. Activez la localisation du téléphone puis réessayez.",
                )
            }
            promesse.resolve(true)
        } catch (erreur: SecurityException) {
            promesse.reject(
                "PERMISSION_BLUETOOTH",
                "Permission refusée. Autorisez les appareils à proximité (et la localisation).",
                erreur,
            )
        } catch (erreur: Exception) {
            promesse.reject("BLUETOOTH_RECHERCHE", erreur.message, erreur)
        }
    }

    @ReactMethod
    fun arreterRecherche(promesse: Promise) {
        try {
            obtenirAdaptateur()?.cancelDiscovery()
        } catch (_: Exception) {
            // Permission absente ou Bluetooth coupé : rien à arrêter.
        }
        promesse.resolve(true)
    }

    /**
     * Appaire un appareil trouvé par la recherche. Android affiche lui-même la
     * demande de code PIN ; la promesse est résolue une fois l'appairage fait.
     */
    @ReactMethod
    fun appairer(adresse: String, promesse: Promise) {
        try {
            val adaptateur = obtenirAdaptateur()
                ?: throw IllegalStateException("Bluetooth indisponible sur cet appareil.")
            val appareil = adaptateur.getRemoteDevice(adresse)
            if (appareil.bondState == BluetoothDevice.BOND_BONDED) {
                promesse.resolve(true)
                return
            }
            enregistrerRecepteurBluetooth()
            try {
                adaptateur.cancelDiscovery()
            } catch (_: Exception) {
                // La recherche en cours n'empêche pas l'appairage.
            }
            appairagesEnAttente.remove(adresse)?.reject("BLUETOOTH_APPAIRAGE", "Appairage relancé.")
            appairagesEnAttente[adresse] = promesse
            if (appareil.bondState != BluetoothDevice.BOND_BONDING && !appareil.createBond()) {
                appairagesEnAttente.remove(adresse)
                promesse.reject("BLUETOOTH_APPAIRAGE", "Appairage refusé par le téléphone.")
            }
        } catch (erreur: SecurityException) {
            appairagesEnAttente.remove(adresse)
            promesse.reject(
                "PERMISSION_BLUETOOTH",
                "Permission Bluetooth refusée. Autorisez les appareils à proximité.",
                erreur,
            )
        } catch (erreur: Exception) {
            appairagesEnAttente.remove(adresse)
            promesse.reject("BLUETOOTH_APPAIRAGE", erreur.message, erreur)
        }
    }

    @ReactMethod
    fun connecter(adresse: String, promesse: Promise) {
        try {
            deconnecterInterne()
            val adaptateur = obtenirAdaptateur()
                ?: throw IllegalStateException("Bluetooth indisponible sur cet appareil.")
            val appareil = adaptateur.getRemoteDevice(adresse)
            nomAppareil = appareil.name
            adresseAppareil = adresse
            // Chaque session a son propre analyseur : un ancien fil encore en
            // train de finir n'écrit jamais dans celui de la nouvelle session.
            val analyseurSession = AnalyseurNmeaGnss()
            analyseur = analyseurSession
            compteurLignes = 0
            compteurOctets = 0
            dernierDiagnosticMs = 0L
            methodeConnexion = null
            val maSession = synchronized(verrou) { ++session }
            changerStatut("connexion", null)

            filBluetooth = thread(start = true, name = "foncier-nmea-bridge") {
                var socket: BluetoothSocket? = null
                try {
                    socket = ouvrirSocketRfcomm(adaptateur, appareil, maSession)
                    if (!sessionActive(maSession)) return@thread
                    changerStatut("connecte", null)

                    // Lecture par blocs (et non readLine) : permet de voir
                    // TOUT ce que le récepteur envoie, même du binaire sans fin
                    // de ligne, et de le remonter au diagnostic.
                    val flux = socket.inputStream
                    val tampon = ByteArray(2048)
                    val accumulateur = StringBuilder()
                    while (sessionActive(maSession)) {
                        val lus = flux.read(tampon)
                        if (lus < 0) break
                        if (lus == 0) continue

                        compteurOctets += lus
                        val morceau = String(tampon, 0, lus, Charsets.ISO_8859_1)
                        accumulateur.append(morceau)
                        emettreDiagnostic(apercuLisible(morceau))

                        var coupure = accumulateur.indexOf("\n")
                        while (coupure >= 0) {
                            val ligne = accumulateur.substring(0, coupure).trim()
                            accumulateur.delete(0, coupure + 1)
                            if (ligne.isNotEmpty() && sessionActive(maSession)) {
                                compteurLignes += 1
                                AnalyseurNmeaGnss.extraireTrame(ligne)
                                    ?.let { traiterTrameNmea(it, analyseurSession) }
                            }
                            coupure = accumulateur.indexOf("\n")
                        }

                        // Protocole binaire sans saut de ligne : éviter que le
                        // tampon grossisse indéfiniment.
                        if (accumulateur.length > 4096) {
                            accumulateur.setLength(0)
                        }
                    }
                } catch (erreur: Exception) {
                    if (sessionActive(maSession)) {
                        changerStatut("erreur", erreur.message ?: "Connexion Bluetooth perdue.")
                    }
                } finally {
                    // On ne ferme que NOTRE socket, jamais celui d'une session
                    // plus récente.
                    try {
                        socket?.close()
                    } catch (_: Exception) {
                        // Fermeture silencieuse après coupure Bluetooth.
                    }
                    synchronized(verrou) {
                        if (socket != null && socketBluetooth === socket) socketBluetooth = null
                    }
                    if (sessionActive(maSession) && statut != "erreur") {
                        changerStatut("deconnecte", null)
                    }
                }
            }
            promesse.resolve(construireEtat())
        } catch (erreur: SecurityException) {
            promesse.reject(
                "PERMISSION_BLUETOOTH",
                "Permission Bluetooth refusée. Autorisez les appareils à proximité.",
                erreur,
            )
        } catch (erreur: Exception) {
            promesse.reject("BLUETOOTH_CONNEXION", erreur.message, erreur)
        }
    }

    @ReactMethod
    fun deconnecter(promesse: Promise) {
        deconnecterInterne()
        changerStatut("deconnecte", null)
        promesse.resolve(construireEtat())
    }

    @ReactMethod
    fun obtenirEtat(promesse: Promise) {
        promesse.resolve(construireEtat())
    }

    /**
     * Injecte une trame NMEA sans Bluetooth : utilisée par le mode démo de
     * l'application et par les tests (même chemin de parsing que le flux réel).
     */
    @ReactMethod
    fun injecterNmea(trame: String, promesse: Promise) {
        try {
            val fixEmis = traiterTrameNmea(trame.trim())
            promesse.resolve(fixEmis)
        } catch (erreur: Exception) {
            promesse.reject("NMEA_INVALIDE", erreur.message, erreur)
        }
    }

    // Requis par NativeEventEmitter (aucune action nécessaire côté natif).
    @ReactMethod
    fun addListener(nomEvenement: String) = Unit

    @ReactMethod
    fun removeListeners(compte: Double) = Unit

    /**
     * Toutes les données décodées du récepteur (champs nommés) et la dernière
     * trame brute de chaque type reçu, décodé ou non (rien n'est perdu).
     */
    @ReactMethod
    fun obtenirDonneesRecepteur(promesse: Promise) {
        try {
            val a = analyseur
            val resultat = donneesVersMap(a.instantane())
            val trames = Arguments.createMap()
            a.trames.values.forEach { t ->
                val entree = Arguments.createMap()
                entree.putString("trame", t.trame)
                val champs = Arguments.createArray()
                t.champs.forEach { champs.pushString(it) }
                entree.putArray("champs", champs)
                entree.putDouble("horodatage", t.horodatageMs.toDouble())
                entree.putInt("compteur", t.compteur)
                trames.putMap(t.type, entree)
            }
            resultat.putMap("trames", trames)
            resultat.putMap("compteurs", compteursVersMap(a))
            promesse.resolve(resultat)
        } catch (erreur: Exception) {
            promesse.reject("NMEA_DONNEES", erreur.message, erreur)
        }
    }

    // ------------------------------------------------------------------
    // Parsing NMEA (délégué à AnalyseurNmeaGnss)
    // ------------------------------------------------------------------

    /** Retourne true si la trame a produit un fix émis vers JavaScript. */
    private fun traiterTrameNmea(trame: String, a: AnalyseurNmeaGnss = analyseur): Boolean {
        return when (val resultat = a.traiter(trame)) {
            is AnalyseurNmeaGnss.Resultat.Fix -> {
                emettreFix(fixVersMap(resultat))
                if (statut == "connecte") changerStatut("flux_nmea", null)
                val d = resultat.donnees
                Log.i(
                    TAG,
                    "fix ${d.source} lat=${d.latitude} lon=${d.longitude} fix=${d.qualiteFix} " +
                        "sats=${d.satellitesUtilises} hdop=${d.hdop} precisionGst=${d.precisionM}",
                )
                true
            }
            is AnalyseurNmeaGnss.Resultat.SansPosition -> {
                emettreSansPosition(resultat.satellites, resultat.source)
                false
            }
            else -> false
        }
    }

    /**
     * Fix émis vers JS. Les champs historiques (latitude ... trameNmea) gardent
     * leur nom et leur sens ; tous les autres champs décodés sont ajoutés.
     */
    private fun fixVersMap(fix: AnalyseurNmeaGnss.Resultat.Fix): WritableMap {
        val d = fix.donnees
        val carte = donneesVersMap(d)
        mettreNombre(carte, "fixQuality", d.qualiteFix)
        mettreNombre(carte, "satellites", d.satellitesUtilises)
        // precisionM = valeur MESURÉE (GST) uniquement, sinon null.
        // precisionEstimeeM = repère indicatif issu du HDOP, affiché mais
        // jamais enregistré ni utilisé comme critère de qualité.
        carte.putString("precisionSource", if (d.precisionM != null) "gst" else "estimation")
        mettreNombre(carte, "precisionEstimeeM", d.hdop?.let { (it * 2.0).coerceAtLeast(0.2) })
        carte.putDouble("horodatage", fix.horodatageMs.toDouble())
        carte.putString("trameNmea", fix.trame)
        return carte
    }

    private fun donneesVersMap(d: DonneesGnss): WritableMap {
        val m = Arguments.createMap()
        m.putString("source", d.source)
        mettreNombre(m, "latitude", d.latitude)
        mettreNombre(m, "longitude", d.longitude)
        mettreNombre(m, "qualiteFix", d.qualiteFix)
        m.putString("qualiteBrute", d.qualiteBrute)
        m.putString("heureUtc", d.heureUtc)
        m.putString("dateUtc", d.dateUtc)
        mettreNombre(m, "altitudeM", d.altitudeM)
        mettreNombre(m, "hauteurOrthometriqueM", d.hauteurOrthometriqueM)
        mettreNombre(m, "separationGeoidaleM", d.separationGeoidaleM)
        mettreNombre(m, "hauteurEllipsoidaleM", d.hauteurEllipsoidaleM)
        m.putString("referenceAltitude", d.referenceAltitude)
        mettreNombre(m, "satellitesUtilises", d.satellitesUtilises)
        mettreNombre(m, "satellitesVisibles", d.satellitesVisibles)
        val visibles = Arguments.createMap()
        d.satellitesVisiblesParSysteme.forEach { (systeme, n) -> visibles.putInt(systeme, n) }
        m.putMap("satellitesVisiblesParSysteme", visibles)
        val prns = Arguments.createMap()
        d.prnUtilisesParSysteme.forEach { (systeme, liste) ->
            val tableau = Arguments.createArray()
            liste.forEach { tableau.pushString(it) }
            prns.putArray(systeme, tableau)
        }
        m.putMap("prnUtilisesParSysteme", prns)
        m.putString("modeGsa", d.modeGsa)
        mettreNombre(m, "typeFixGsa", d.typeFixGsa)
        m.putString("modeGns", d.modeGns)
        mettreNombre(m, "hdop", d.hdop)
        mettreNombre(m, "pdop", d.pdop)
        mettreNombre(m, "vdop", d.vdop)
        mettreNombre(m, "tdop", d.tdop)
        mettreNombre(m, "ageCorrectionS", d.ageCorrectionS)
        m.putString("idStationBase", d.idStationBase)
        mettreNombre(m, "rmsResidusM", d.rmsResidusM)
        mettreNombre(m, "ellipseDemiGrandAxeM", d.ellipseDemiGrandAxeM)
        mettreNombre(m, "ellipseDemiPetitAxeM", d.ellipseDemiPetitAxeM)
        mettreNombre(m, "ellipseOrientationDeg", d.ellipseOrientationDeg)
        mettreNombre(m, "sigmaLatM", d.sigmaLatM)
        mettreNombre(m, "sigmaLonM", d.sigmaLonM)
        mettreNombre(m, "sigmaAltM", d.sigmaAltM)
        mettreNombre(m, "precisionM", d.precisionM)
        mettreNombre(m, "vitesseMs", d.vitesseMs)
        mettreNombre(m, "capDeg", d.capDeg)
        mettreNombre(m, "declinaisonMagnetiqueDeg", d.declinaisonMagnetiqueDeg)
        m.putString("statutRmc", d.statutRmc)
        m.putString("modeRmc", d.modeRmc)
        val recepteur = Arguments.createMap()
        recepteur.putString("modele", d.modeleRecepteur)
        recepteur.putString("firmware", d.firmwareRecepteur)
        recepteur.putString("numeroSerie", d.numeroSerieRecepteur)
        recepteur.putString("options", d.optionsRecepteur)
        recepteur.putString("port", d.portRecepteur)
        recepteur.putString("nomBluetooth", nomAppareil)
        recepteur.putString("adresseBluetooth", adresseAppareil)
        m.putMap("recepteur", recepteur)
        return m
    }

    private fun compteursVersMap(a: AnalyseurNmeaGnss): WritableMap {
        val c = Arguments.createMap()
        c.putInt("trames", a.compteurTrames)
        c.putInt("corrompues", a.compteurCorrompues)
        c.putInt("position", a.compteurPosition)
        c.putInt("positionSansFix", a.compteurPositionSansFix)
        c.putInt("lignes", compteurLignes)
        c.putInt("octets", compteurOctets)
        val types = Arguments.createMap()
        a.compteursParType().forEach { (type, n) -> types.putInt(type, n) }
        c.putMap("types", types)
        return c
    }

    private fun mettreNombre(carte: WritableMap, cle: String, valeur: Number?) {
        when (valeur) {
            null -> carte.putNull(cle)
            is Int -> carte.putInt(cle, valeur)
            else -> carte.putDouble(cle, valeur.toDouble())
        }
    }

    // ------------------------------------------------------------------
    // État et événements
    // ------------------------------------------------------------------

    /**
     * Ouvre un canal RFCOMM en essayant successivement plusieurs méthodes.
     *
     * Beaucoup de récepteurs GNSS (CHCNAV, Stonex, South, u-blox...) refusent
     * la connexion RFCOMM "sécurisée" standard. On tente donc, dans l'ordre :
     *   1. sécurisé via SDP (UUID SPP standard)
     *   2. non sécurisé via SDP
     *   3. réflexion sur le canal 1 (contourne la découverte SDP)
     *   4. réflexion sur le canal 1 en mode non sécurisé
     * La première méthode qui aboutit est conservée.
     */
    private fun ouvrirSocketRfcomm(
        adaptateur: BluetoothAdapter,
        appareil: BluetoothDevice,
        maSession: Int,
    ): BluetoothSocket {
        val erreurs = mutableListOf<String>()
        val strategies: List<Pair<String, () -> BluetoothSocket>> = listOf(
            "securise" to { appareil.createRfcommSocketToServiceRecord(UUID_SPP) },
            "non-securise" to { appareil.createInsecureRfcommSocketToServiceRecord(UUID_SPP) },
            "reflexion-canal-1" to {
                val methode = appareil.javaClass.getMethod(
                    "createRfcommSocket",
                    Int::class.javaPrimitiveType,
                )
                methode.invoke(appareil, 1) as BluetoothSocket
            },
            "reflexion-canal-1-non-securise" to {
                val methode = appareil.javaClass.getMethod(
                    "createInsecureRfcommSocket",
                    Int::class.javaPrimitiveType,
                )
                methode.invoke(appareil, 1) as BluetoothSocket
            },
        )

        for ((nom, fabrique) in strategies) {
            // Déconnexion demandée pendant les tentatives : on abandonne au
            // lieu d'essayer les stratégies suivantes.
            if (!sessionActive(maSession)) throw IOException("Connexion annulée.")
            essayerSocket(adaptateur, erreurs, nom, maSession, fabrique)?.let { return it }
        }
        if (!sessionActive(maSession)) throw IOException("Connexion annulée.")

        // Le detail des quatre strategies part dans le journal : sur le terrain,
        // l'agent a besoin d'une consigne, pas d'une trace technique.
        Log.w(TAG, "Echec RFCOMM, toutes strategies : ${erreurs.joinToString(" | ")}")
        throw IOException(
            "Connexion au recepteur impossible. Verifiez qu'il est allume, " +
                "a portee, et qu'il s'agit bien d'un recepteur GNSS appaire.",
        )
    }

    private fun essayerSocket(
        adaptateur: BluetoothAdapter,
        erreurs: MutableList<String>,
        methode: String,
        maSession: Int,
        fabrique: () -> BluetoothSocket,
    ): BluetoothSocket? {
        var socket: BluetoothSocket? = null
        return try {
            val cree = fabrique()
            socket = cree
            // Publié AVANT connect() pour que deconnecterInterne() puisse le
            // fermer et débloquer la tentative en cours.
            synchronized(verrou) {
                if (session != maSession) {
                    cree.close()
                    throw IOException("Connexion annulée.")
                }
                socketBluetooth = cree
            }
            // cancelDiscovery accélère la connexion, mais exige BLUETOOTH_SCAN
            // (Android 12+). Non critique pour un appareil déjà appairé : on
            // ignore l'échec pour ne pas bloquer la connexion.
            try {
                adaptateur.cancelDiscovery()
            } catch (_: Exception) {
                // Permission BLUETOOTH_SCAN absente : on continue quand même.
            }
            socket.connect()
            methodeConnexion = methode
            Log.i(TAG, "Connexion RFCOMM reussie via $methode")
            socket
        } catch (erreur: Exception) {
            erreurs.add("$methode: ${erreur.message}")
            Log.w(TAG, "Echec connexion RFCOMM ($methode): ${erreur.message}")
            try {
                socket?.close()
            } catch (_: Exception) {
                // Fermeture silencieuse avant la tentative suivante.
            }
            synchronized(verrou) {
                if (socket != null && socketBluetooth === socket) socketBluetooth = null
            }
            null
        }
    }

    private fun decrireAppareil(appareil: BluetoothDevice, nomDiffuse: String?): WritableMap {
        val entree = Arguments.createMap()
        entree.putString("nom", nomDiffuse ?: appareil.name)
        entree.putString("adresse", appareil.address)
        entree.putBoolean("appaire", appareil.bondState == BluetoothDevice.BOND_BONDED)
        return entree
    }

    private fun enregistrerRecepteurBluetooth() {
        if (recepteurBluetooth != null) return
        val recepteur = object : BroadcastReceiver() {
            override fun onReceive(contexte: Context, intention: Intent) {
                try {
                    traiterDiffusionBluetooth(intention)
                } catch (erreur: SecurityException) {
                    Log.w(TAG, "Diffusion Bluetooth ignorée (permission): ${erreur.message}")
                }
            }
        }
        val filtre = IntentFilter().apply {
            addAction(BluetoothDevice.ACTION_FOUND)
            addAction(BluetoothDevice.ACTION_NAME_CHANGED)
            addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
            addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED)
        }
        // NOT_EXPORTED : les diffusions du système Bluetooth arrivent quand
        // même, mais une autre application ne peut pas en injecter de fausses
        // (ex. un faux BOND_STATE_CHANGED qui validerait un appairage).
        ContextCompat.registerReceiver(
            reactApplicationContext,
            recepteur,
            filtre,
            ContextCompat.RECEIVER_NOT_EXPORTED,
        )
        recepteurBluetooth = recepteur
    }

    private fun appareilDeLIntention(intention: Intent): BluetoothDevice? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intention.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
        } else {
            @Suppress("DEPRECATION")
            intention.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
        }

    private fun traiterDiffusionBluetooth(intention: Intent) {
        when (intention.action) {
            BluetoothDevice.ACTION_FOUND, BluetoothDevice.ACTION_NAME_CHANGED -> {
                val appareil = appareilDeLIntention(intention) ?: return
                val nom = intention.getStringExtra(BluetoothDevice.EXTRA_NAME)
                emettreEvenement("onAppareilBluetoothTrouve", decrireAppareil(appareil, nom))
            }
            BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> {
                emettreEvenement("onRechercheBluetoothTerminee", Arguments.createMap())
            }
            BluetoothDevice.ACTION_BOND_STATE_CHANGED -> {
                val appareil = appareilDeLIntention(intention) ?: return
                val etat = intention.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, BluetoothDevice.ERROR)
                val precedent = intention.getIntExtra(
                    BluetoothDevice.EXTRA_PREVIOUS_BOND_STATE,
                    BluetoothDevice.ERROR,
                )
                if (etat == BluetoothDevice.BOND_BONDED) {
                    appairagesEnAttente.remove(appareil.address)?.resolve(true)
                    emettreEvenement("onAppareilBluetoothTrouve", decrireAppareil(appareil, null))
                } else if (etat == BluetoothDevice.BOND_NONE && precedent == BluetoothDevice.BOND_BONDING) {
                    appairagesEnAttente.remove(appareil.address)?.reject(
                        "BLUETOOTH_APPAIRAGE",
                        "Appairage annulé ou code PIN refusé. Réessayez avec 0000 ou 1234.",
                    )
                }
            }
        }
    }

    private fun obtenirAdaptateur(): BluetoothAdapter? {
        val gestionnaire = reactApplicationContext
            .getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        return gestionnaire?.adapter
    }

    /**
     * Termine la session en cours : le fil de lecture devient muet (numéro de
     * session périmé) et la fermeture du socket débloque son read() ou son
     * connect() en cours.
     */
    private fun deconnecterInterne() {
        val socket = synchronized(verrou) {
            session += 1
            val courant = socketBluetooth
            socketBluetooth = null
            courant
        }
        filBluetooth?.interrupt()
        filBluetooth = null
        try {
            socket?.close()
        } catch (_: Exception) {
            // Fermeture silencieuse.
        }
    }

    private fun sessionActive(maSession: Int) = session == maSession

    private fun changerStatut(nouveau: String, messageErreur: String?) {
        statut = nouveau
        val etat = construireEtat()
        if (messageErreur != null) etat.putString("messageErreur", messageErreur)
        emettreEvenement("onEtatPontRtk", etat)
    }

    private fun construireEtat(): WritableMap {
        val etat = Arguments.createMap()
        etat.putString("statut", statut)
        etat.putNull("messageErreur")
        etat.putString("nomAppareil", nomAppareil)
        etat.putString("adresseAppareil", adresseAppareil)
        return etat
    }

    /** Rend lisible un morceau brut (le binaire devient des points). */
    private fun apercuLisible(texte: String): String {
        val nettoye = texte.map { c -> if (c.code in 32..126) c else '.' }.joinToString("")
        return if (nettoye.length > 180) nettoye.substring(0, 180) else nettoye
    }

    /**
     * Remonte à JS ce qui arrive réellement du récepteur (diagnostic).
     * Limité à 1 envoi/seconde : le récepteur peut débiter des dizaines de
     * trames par seconde (ex. $GTIMU), inutile d'inonder le pont React Native.
     */
    private fun emettreDiagnostic(apercu: String) {
        val maintenant = System.currentTimeMillis()
        if (maintenant - dernierDiagnosticMs < 1000L) return
        dernierDiagnosticMs = maintenant

        val a = analyseur
        val diagnostic = Arguments.createMap()
        diagnostic.putString("trame", apercu)
        diagnostic.putInt("compteur", a.compteurTrames)
        diagnostic.putInt("lignes", compteurLignes)
        diagnostic.putInt("octets", compteurOctets)
        // Trames de position toutes familles (GGA, GNS, PASHR,POS, PTNL,GGK, RMC).
        diagnostic.putInt("position", a.compteurPosition)
        diagnostic.putInt("positionSansFix", a.compteurPositionSansFix)
        // Alias historiques, désormais comptés toutes familles confondues.
        diagnostic.putInt("gga", a.compteurPosition)
        diagnostic.putInt("ggaSansFix", a.compteurPositionSansFix)
        diagnostic.putInt("corrompues", a.compteurCorrompues)
        diagnostic.putString("methode", methodeConnexion)
        val types = Arguments.createMap()
        a.compteursParType().forEach { (type, n) -> types.putInt(type, n) }
        diagnostic.putMap("types", types)
        emettreEvenement("onTrameNmeaBrute", diagnostic)
    }

    /**
     * Trame de position reçue sans fix (GGA qualité 0, $PASHR,POS vide...) :
     * le récepteur est vivant mais n'a pas encore de solution. JavaScript doit
     * le savoir pour ne pas basculer sur le GPS du téléphone. 1 envoi/seconde.
     */
    private fun emettreSansPosition(satellites: Int?, source: String) {
        val maintenant = System.currentTimeMillis()
        if (maintenant - dernierSansPositionMs < 1000L) return
        dernierSansPositionMs = maintenant
        val evenement = Arguments.createMap()
        evenement.putDouble("horodatage", maintenant.toDouble())
        mettreNombre(evenement, "satellites", satellites)
        evenement.putString("source", source)
        emettreEvenement("onGgaSansPosition", evenement)
    }

    private fun emettreFix(fix: WritableMap) {
        emettreEvenement("onGnssFix", fix)
    }

    private fun emettreEvenement(nom: String, donnees: WritableMap) {
        try {
            reactApplicationContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(nom, donnees)
        } catch (erreur: Exception) {
            Log.w(TAG, "Émission de l'événement $nom impossible: ${erreur.message}")
        }
    }

    override fun invalidate() {
        deconnecterInterne()
        recepteurBluetooth?.let { recepteur ->
            try {
                reactApplicationContext.unregisterReceiver(recepteur)
            } catch (_: Exception) {
                // Déjà désenregistré.
            }
        }
        recepteurBluetooth = null
        appairagesEnAttente.keys.toList().forEach { adresse ->
            appairagesEnAttente.remove(adresse)?.reject("BLUETOOTH_APPAIRAGE", "Module arrêté.")
        }
        super.invalidate()
    }
}
