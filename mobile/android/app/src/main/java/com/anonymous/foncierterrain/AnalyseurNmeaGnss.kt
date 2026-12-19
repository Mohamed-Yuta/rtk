package com.anonymous.foncierterrain

import java.util.Locale
import kotlin.math.sqrt

/**
 * Analyseur NMEA générique, toutes marques de récepteurs GNSS.
 *
 * Kotlin pur (aucune dépendance Android / React Native) : testable sur JVM.
 * Même logique que tools/test_connexion_gnss.py.
 *
 * Trames de position reconnues (une seule famille suffit) :
 *   - NMEA standard, tout talker (GP, GN, GL, GA, GB, BD, GQ...) : GGA, GNS, RMC
 *   - Ashtech / Spectra / ProMark : $PASHR,POS
 *   - Trimble et compatibles      : $PTNL,GGK
 * Trames complémentaires : GST (précision), GSA (DOP, PRN), GSV (satellites
 * visibles), VTG (vitesse), ZDA (date), $PASHR,RID / PRT (identification).
 *
 * Toutes les valeurs décodées sont conservées dans [DonneesGnss] (champs
 * nommés) et la dernière trame brute de CHAQUE type reçu est conservée dans
 * [trames], y compris les trames non décodées (rien n'est perdu).
 */
class AnalyseurNmeaGnss(private val horloge: () -> Long = System::currentTimeMillis) {

    companion object {
        const val FENETRE_FRAICHEUR_MS = 5_000L

        /** Sources de position, de la plus prioritaire à la moins prioritaire. */
        val PRIORITE_SOURCES = listOf("GGA", "GNS", "PTNL,GGK", "PASHR,POS", "RMC")

        private val SYSTEMES_TALKER = mapOf(
            "GP" to "GPS", "GL" to "GLONASS", "GA" to "Galileo", "GB" to "BeiDou",
            "BD" to "BeiDou", "GQ" to "QZSS", "GI" to "NavIC", "GN" to "Multi",
        )

        /** Identifiant de système GNSS (dernier champ GSA/GSV, NMEA 4.10+). */
        private val SYSTEMES_ID = mapOf(
            "1" to "GPS", "2" to "GLONASS", "3" to "Galileo", "4" to "BeiDou", "5" to "QZSS", "6" to "NavIC",
        )

        // Conversion des qualités propriétaires vers l'échelle GGA
        // (0 invalide, 1 autonome, 2 DGPS/SBAS, 4 RTK fixe, 5 RTK flottant).
        private val ASHTECH_VERS_GGA = mapOf(0 to 1, 1 to 2, 2 to 5, 3 to 4, 9 to 2)
        private val TRIMBLE_VERS_GGA = mapOf(
            0 to 0, 1 to 1, 2 to 5, 3 to 4, 4 to 2, 5 to 2,
            6 to 5, 7 to 4, 8 to 5, 9 to 4, 10 to 2, 11 to 2, 13 to 2,
        )
        private val GNS_VERS_GGA = mapOf(
            'R' to 4, 'F' to 5, 'D' to 2, 'P' to 3, 'A' to 1, 'E' to 6, 'M' to 7, 'S' to 8, 'N' to 0,
        )

        /** Qualités GGA classées du pire au meilleur. */
        private val RANG_QUALITE = listOf(0, 8, 7, 6, 1, 3, 2, 5, 4)

        private const val NOEUDS_VERS_MS = 0.514444

        /**
         * Extrait la trame d'une ligne reçue. Un paquet Bluetooth peut porter
         * du bruit (binaire, fin de trame tronquée) avant le début de la
         * trame : on part du DERNIER '$' ('$' est réservé en NMEA et ne peut
         * pas apparaître dans un champ), à défaut du dernier '!'.
         * Même règle que tools/test_connexion_gnss.py.
         */
        fun extraireTrame(ligne: String): String? {
            val dollar = ligne.lastIndexOf('$')
            val debut = if (dollar >= 0) dollar else ligne.lastIndexOf('!')
            return if (debut >= 0) ligne.substring(debut) else null
        }
    }

    /** Dernière trame brute d'un type donné, avec tous ses champs. */
    data class TrameRecue(
        val type: String,
        val trame: String,
        val champs: List<String>,
        val horodatageMs: Long,
        val compteur: Int,
    )

    sealed class Resultat {
        object Rejetee : Resultat()
        object Information : Resultat()
        data class Fix(val donnees: DonneesGnss, val trame: String, val horodatageMs: Long) : Resultat()
        data class SansPosition(val satellites: Int?, val source: String) : Resultat()
    }

    var donnees = DonneesGnss()
        private set
    private val tramesRecues = LinkedHashMap<String, TrameRecue>()
    private val sourcesVuesMs = HashMap<String, Long>()

    var compteurTrames = 0
        private set
    var compteurCorrompues = 0
        private set
    var compteurPosition = 0
        private set
    var compteurPositionSansFix = 0
        private set

    val trames: Map<String, TrameRecue>
        @Synchronized get() = LinkedHashMap(tramesRecues)

    @Synchronized
    fun compteursParType(): Map<String, Int> = tramesRecues.mapValues { it.value.compteur }

    /** Instantané des données, sans les valeurs périmées (précision, vitesse). */
    @Synchronized
    fun instantane(): DonneesGnss = appliquerFraicheur(donnees.copy(), horloge())

    // ------------------------------------------------------------------
    // Entrée
    // ------------------------------------------------------------------

    @Synchronized
    fun traiter(trameBrute: String): Resultat {
        val trame = trameBrute.trim()
        if (!trame.startsWith("$") && !trame.startsWith("!")) return Resultat.Rejetee
        if (!checksumValide(trame)) {
            compteurCorrompues += 1
            return Resultat.Rejetee
        }
        compteurTrames += 1
        val maintenant = horloge()
        val champs = trame.substring(1).substringBefore("*").split(",")
        val adresse = champs[0].uppercase(Locale.US)
        val proprietaire = adresse.startsWith("P")

        // Clé de conservation : adresse complète (GNGGA, GLGSV...) ou
        // "PASHR,POS" pour une trame propriétaire.
        val cle = if (proprietaire && champs.size > 1) "$adresse,${champs[1]}" else adresse
        val precedente = tramesRecues[cle]
        tramesRecues[cle] = TrameRecue(cle, trame, champs, maintenant, (precedente?.compteur ?: 0) + 1)

        val type = when {
            proprietaire -> cle
            adresse.length == 5 -> adresse.substring(2)
            else -> adresse
        }
        val talker = if (!proprietaire && adresse.length == 5) adresse.substring(0, 2) else null

        return when (type) {
            "GGA", "GNS", "RMC", "PASHR,POS", "PTNL,GGK" -> traiterPosition(type, champs, trame, maintenant)
            "GST" -> { lireGst(champs, maintenant); Resultat.Information }
            "GSA" -> { lireGsa(champs, talker); Resultat.Information }
            "GSV" -> { lireGsv(champs, talker); Resultat.Information }
            "VTG" -> { lireVtg(champs, maintenant); Resultat.Information }
            "ZDA" -> { lireZda(champs); Resultat.Information }
            "PASHR,RID" -> { lireRidAshtech(champs); Resultat.Information }
            "PASHR,PRT" -> { donnees.portRecepteur = champs.getOrNull(2); Resultat.Information }
            else -> Resultat.Information
        }
    }

    // ------------------------------------------------------------------
    // Trames de position
    // ------------------------------------------------------------------

    private fun traiterPosition(type: String, champs: List<String>, trame: String, maintenant: Long): Resultat {
        sourcesVuesMs[type] = maintenant
        // RMC complète toujours vitesse, cap et date, quelle que soit la source.
        if (type == "RMC") lireRmcMouvement(champs, maintenant)

        // Une source plus prioritaire est active : on conserve la trame brute
        // mais on ne mélange pas deux sources dans les champs nommés.
        val rang = PRIORITE_SOURCES.indexOf(type)
        val masquee = PRIORITE_SOURCES.take(rang).any { autre ->
            val vue = sourcesVuesMs[autre] ?: return@any false
            maintenant - vue in 0..FENETRE_FRAICHEUR_MS
        }
        if (masquee) return Resultat.Information

        val d = donnees
        val ok = when (type) {
            "GGA" -> lireGga(champs, d)
            "GNS" -> lireGns(champs, d)
            "PASHR,POS" -> lirePosAshtech(champs, d)
            "PTNL,GGK" -> lireGgkTrimble(champs, d)
            else -> lireRmcPosition(champs, d)
        }
        if (!ok) return Resultat.Information
        d.source = type
        compteurPosition += 1

        val qualite = d.qualiteFix ?: 0
        if (qualite <= 0 || d.latitude == null || d.longitude == null) {
            compteurPositionSansFix += 1
            return Resultat.SansPosition(d.satellitesUtilises, type)
        }
        return Resultat.Fix(appliquerFraicheur(d.copy(), maintenant), trame, maintenant)
    }

    private fun reinitialiserPosition(d: DonneesGnss) {
        d.latitude = null; d.longitude = null; d.qualiteFix = null; d.qualiteBrute = null
        d.hauteurOrthometriqueM = null; d.separationGeoidaleM = null
        d.hauteurEllipsoidaleM = null; d.altitudeM = null; d.referenceAltitude = null
        d.satellitesUtilises = null; d.hdop = null; d.ageCorrectionS = null; d.idStationBase = null
        d.modeGns = null
    }

    private fun lireGga(c: List<String>, d: DonneesGnss): Boolean {
        if (c.size < 10) return false
        reinitialiserPosition(d)
        d.heureUtc = c[1].ifBlank { null }
        d.latitude = coordonnee(c[2], c[3], 90.0)
        d.longitude = coordonnee(c[4], c[5], 180.0)
        d.qualiteBrute = c[6].ifBlank { null }
        d.qualiteFix = c[6].toIntOrNull() ?: 0
        d.satellitesUtilises = c[7].toIntOrNull()
        d.hdop = c[8].toDoubleOrNull()
        renseignerHauteurs(d, c[9].toDoubleOrNull(), c.getOrNull(11)?.toDoubleOrNull())
        d.ageCorrectionS = c.getOrNull(13)?.toDoubleOrNull()
        d.idStationBase = c.getOrNull(14)?.ifBlank { null }
        return true
    }

    private fun lireGns(c: List<String>, d: DonneesGnss): Boolean {
        // $--GNS,utc,lat,N,lon,E,modes,sats,hdop,H,N,age,base[,statut]
        if (c.size < 10) return false
        reinitialiserPosition(d)
        d.heureUtc = c[1].ifBlank { null }
        d.latitude = coordonnee(c[2], c[3], 90.0)
        d.longitude = coordonnee(c[4], c[5], 180.0)
        val modes = c[6].ifBlank { "N" }
        d.modeGns = modes
        d.qualiteBrute = modes
        d.qualiteFix = modes.map { GNS_VERS_GGA[it] ?: 0 }.maxByOrNull { RANG_QUALITE.indexOf(it) } ?: 0
        d.satellitesUtilises = c[7].toIntOrNull()
        d.hdop = c[8].toDoubleOrNull()
        renseignerHauteurs(d, c[9].toDoubleOrNull(), c.getOrNull(10)?.toDoubleOrNull())
        d.ageCorrectionS = c.getOrNull(11)?.toDoubleOrNull()
        d.idStationBase = c.getOrNull(12)?.ifBlank { null }
        return true
    }

    private fun lirePosAshtech(c: List<String>, d: DonneesGnss): Boolean {
        // $PASHR,POS,mode,sats,utc,lat,N,lon,E,alt,age,cog,sog,vvert,pdop,hdop,vdop,tdop,base
        if (c.size < 10) return false
        reinitialiserPosition(d)
        val mode = c[2].toIntOrNull()
        d.qualiteBrute = c[2].ifBlank { null }
        d.satellitesUtilises = c[3].toIntOrNull()
        d.heureUtc = c[4].ifBlank { null }
        d.latitude = coordonnee(c[5], c[6], 90.0)
        d.longitude = coordonnee(c[7], c[8], 180.0)
        d.qualiteFix = if (mode == null || d.latitude == null) 0 else ASHTECH_VERS_GGA[mode] ?: 1
        // Référence de l'altitude POS non confirmée (ellipsoïde ou géoïde) :
        // à vérifier sur le terrain contre une GGA simultanée.
        d.altitudeM = c[9].toDoubleOrNull()
        d.referenceAltitude = if (d.altitudeM != null) "inconnue" else null
        d.ageCorrectionS = c.getOrNull(10)?.toDoubleOrNull()
        d.pdop = c.getOrNull(14)?.toDoubleOrNull() ?: d.pdop
        d.hdop = c.getOrNull(15)?.toDoubleOrNull()
        d.vdop = c.getOrNull(16)?.toDoubleOrNull() ?: d.vdop
        d.tdop = c.getOrNull(17)?.toDoubleOrNull() ?: d.tdop
        d.idStationBase = c.getOrNull(18)?.ifBlank { null }
        return true
    }

    private fun lireGgkTrimble(c: List<String>, d: DonneesGnss): Boolean {
        // $PTNL,GGK,utc,date(mmjjaa),lat,N,lon,E,qualite,sats,dop,EHTxxx,M
        if (c.size < 11) return false
        reinitialiserPosition(d)
        d.heureUtc = c[2].ifBlank { null }
        d.dateUtc = dateIso(c[3], moisEnPremier = true) ?: d.dateUtc
        d.latitude = coordonnee(c[4], c[5], 90.0)
        d.longitude = coordonnee(c[6], c[7], 180.0)
        d.qualiteBrute = c[8].ifBlank { null }
        d.qualiteFix = c[8].toIntOrNull()?.let { TRIMBLE_VERS_GGA[it] ?: 1 } ?: 0
        d.satellitesUtilises = c[9].toIntOrNull()
        d.pdop = c[10].toDoubleOrNull() ?: d.pdop
        val eht = c.getOrNull(11)?.takeIf { it.startsWith("EHT", ignoreCase = true) }?.substring(3)
        d.hauteurEllipsoidaleM = eht?.toDoubleOrNull()
        d.altitudeM = d.hauteurEllipsoidaleM
        d.referenceAltitude = if (d.altitudeM != null) "ellipsoide" else null
        return true
    }

    private fun lireRmcPosition(c: List<String>, d: DonneesGnss): Boolean {
        if (c.size < 7) return false
        reinitialiserPosition(d)
        d.heureUtc = c[1].ifBlank { null }
        d.latitude = coordonnee(c[3], c[4], 90.0)
        d.longitude = coordonnee(c[5], c[6], 180.0)
        d.qualiteBrute = c[2].ifBlank { null }
        d.qualiteFix = if (c[2].equals("A", ignoreCase = true) && d.latitude != null) 1 else 0
        return true
    }

    /**
     * GGA/GNS : champ H = hauteur orthométrique, champ N = séparation géoïdale.
     * altitudeM garde le comportement historique du pont : H + N (N = 0 si absent).
     */
    private fun renseignerHauteurs(d: DonneesGnss, h: Double?, n: Double?) {
        d.hauteurOrthometriqueM = h
        d.separationGeoidaleM = n
        d.hauteurEllipsoidaleM = if (h != null && n != null) h + n else null
        d.altitudeM = h?.let { it + (n ?: 0.0) }
        d.referenceAltitude = when {
            h == null -> null
            n != null -> "ellipsoide"
            else -> "geoide"
        }
    }

    // ------------------------------------------------------------------
    // Trames complémentaires
    // ------------------------------------------------------------------

    private fun lireGst(c: List<String>, maintenant: Long) {
        // $--GST,utc,rms,demi-grand-axe,demi-petit-axe,orientation,sLat,sLon,sAlt
        if (c.size < 8) return
        val d = donnees
        val sigmaLat = c[6].toDoubleOrNull()
        val sigmaLon = c[7].toDoubleOrNull()
        if (sigmaLat == null || sigmaLon == null) return
        d.rmsResidusM = c[2].toDoubleOrNull()
        d.ellipseDemiGrandAxeM = c[3].toDoubleOrNull()
        d.ellipseDemiPetitAxeM = c[4].toDoubleOrNull()
        d.ellipseOrientationDeg = c[5].toDoubleOrNull()
        d.sigmaLatM = sigmaLat
        d.sigmaLonM = sigmaLon
        d.sigmaAltM = c.getOrNull(8)?.toDoubleOrNull()
        val radiale = sqrt(sigmaLat * sigmaLat + sigmaLon * sigmaLon)
        if (radiale.isNaN() || radiale <= 0.0) return
        d.precisionM = radiale.coerceAtLeast(0.001)
        d.precisionAMs = maintenant
    }

    private fun lireGsa(c: List<String>, talker: String?) {
        // $--GSA,mode,type,prn x12,pdop,hdop,vdop[,systeme]
        if (c.size < 18) return
        val d = donnees
        d.modeGsa = c[1].ifBlank { null }
        d.typeFixGsa = c[2].toIntOrNull()
        // Même nommage que GSV : identifiant de système s'il est fourni
        // (NMEA 4.10), sinon le talker (GP -> GPS, GN -> Multi...).
        val idSysteme = c.getOrNull(18)?.ifBlank { null }
        val systeme = idSysteme?.let { SYSTEMES_ID[it] ?: it }
            ?: SYSTEMES_TALKER[talker] ?: talker ?: "?"
        val prns = c.subList(3, 15).filter { it.isNotBlank() }
        d.prnUtilisesParSysteme = d.prnUtilisesParSysteme + (systeme to prns)
        d.pdop = c[15].toDoubleOrNull() ?: d.pdop
        d.vdop = c[17].toDoubleOrNull() ?: d.vdop
    }

    private fun lireGsv(c: List<String>, talker: String?) {
        // $--GSV,nb_messages,num_message,sats_visibles,...
        if (c.size < 4) return
        val total = c[3].toIntOrNull() ?: return
        val systeme = SYSTEMES_TALKER[talker] ?: talker ?: "?"
        val d = donnees
        d.satellitesVisiblesParSysteme = d.satellitesVisiblesParSysteme + (systeme to total)
        d.satellitesVisibles = d.satellitesVisiblesParSysteme.values.sum()
    }

    private fun lireRmcMouvement(c: List<String>, maintenant: Long) {
        // $--RMC,utc,statut,lat,N,lon,E,noeuds,cap,date,declinaison,E/W,mode
        val d = donnees
        d.statutRmc = c.getOrNull(2)?.ifBlank { null }
        d.dateUtc = c.getOrNull(9)?.let { dateIso(it, moisEnPremier = false) } ?: d.dateUtc
        c.getOrNull(10)?.toDoubleOrNull()?.let { decl ->
            d.declinaisonMagnetiqueDeg = if (c.getOrNull(11).equals("W", ignoreCase = true)) -decl else decl
        }
        d.modeRmc = c.getOrNull(12)?.ifBlank { null }
        if (!c.getOrNull(2).equals("A", ignoreCase = true)) return
        c.getOrNull(7)?.toDoubleOrNull()?.let { d.vitesseMs = it * NOEUDS_VERS_MS }
        c.getOrNull(8)?.toDoubleOrNull()?.let { d.capDeg = it }
        d.mouvementAMs = maintenant
    }

    private fun lireVtg(c: List<String>, maintenant: Long) {
        // $--VTG,cap_vrai,T,cap_mag,M,noeuds,N,kmh,K,mode
        val d = donnees
        val kmh = c.getOrNull(7)?.toDoubleOrNull()
        val noeuds = c.getOrNull(5)?.toDoubleOrNull()
        val vitesse = kmh?.div(3.6) ?: noeuds?.times(NOEUDS_VERS_MS) ?: return
        d.vitesseMs = vitesse
        c.getOrNull(1)?.toDoubleOrNull()?.let { d.capDeg = it }
        d.mouvementAMs = maintenant
    }

    private fun lireZda(c: List<String>) {
        // $--ZDA,utc,jj,mm,aaaa,...
        if (c.size < 5) return
        val jour = c[2].toIntOrNull() ?: return
        val mois = c[3].toIntOrNull() ?: return
        val annee = c[4].toIntOrNull() ?: return
        donnees.dateUtc = String.format(Locale.US, "%04d-%02d-%02d", annee, mois, jour)
        donnees.heureUtc = c[1].ifBlank { null } ?: donnees.heureUtc
    }

    private fun lireRidAshtech(c: List<String>) {
        // $PASHR,RID,modele,firmware,date,date,options,reference,numero_serie
        val d = donnees
        d.modeleRecepteur = c.getOrNull(2)?.ifBlank { null }
        d.firmwareRecepteur = c.getOrNull(3)?.ifBlank { null }
        d.optionsRecepteur = c.getOrNull(6)?.ifBlank { null }
        d.numeroSerieRecepteur = c.lastOrNull()?.takeIf { c.size > 7 && it.isNotBlank() }
    }

    // ------------------------------------------------------------------
    // Outils
    // ------------------------------------------------------------------

    private fun appliquerFraicheur(d: DonneesGnss, maintenant: Long): DonneesGnss {
        if (maintenant - d.precisionAMs !in 0..FENETRE_FRAICHEUR_MS) d.precisionM = null
        if (maintenant - d.mouvementAMs !in 0..FENETRE_FRAICHEUR_MS) {
            d.vitesseMs = null
            d.capDeg = null
        }
        return d
    }

    /** Checksum NMEA (XOR entre '$' et '*'). Trame sans checksum acceptée. */
    private fun checksumValide(trame: String): Boolean {
        val etoile = trame.lastIndexOf('*')
        if (etoile < 0) return true
        val attendu = trame.substring(etoile + 1).trim().take(2)
        if (attendu.length != 2) return false
        var calcul = 0
        for (index in 1 until etoile) calcul = calcul xor trame[index].code
        return attendu.toIntOrNull(16) == calcul
    }

    /** ddmm.mmmm / dddmm.mmmm -> degrés décimaux (position du point décimal). */
    private fun coordonnee(valeur: String, hemisphere: String, limite: Double): Double? {
        if (valeur.isBlank() || hemisphere.isBlank()) return null
        val point = valeur.indexOf('.').let { if (it < 0) valeur.length else it }
        if (point < 3) return null
        val degres = valeur.substring(0, point - 2).toDoubleOrNull() ?: return null
        val minutes = valeur.substring(point - 2).toDoubleOrNull() ?: return null
        if (minutes >= 60.0) return null
        var decimal = degres + minutes / 60.0
        if (decimal > limite) return null
        if (hemisphere.equals("S", ignoreCase = true) || hemisphere.equals("W", ignoreCase = true)) {
            decimal = -decimal
        }
        return decimal
    }

    /** jjmmaa (RMC) ou mmjjaa (Trimble GGK) -> aaaa-mm-jj. */
    private fun dateIso(valeur: String, moisEnPremier: Boolean): String? {
        if (valeur.length != 6 || !valeur.all { it.isDigit() }) return null
        val a = valeur.substring(0, 2)
        val b = valeur.substring(2, 4)
        val (jour, mois) = if (moisEnPremier) b to a else a to b
        return "20${valeur.substring(4, 6)}-$mois-$jour"
    }
}

/**
 * Toutes les données décodées du récepteur, en champs nommés.
 * null = jamais reçu (ou non applicable à la source de position active).
 */
data class DonneesGnss(
    // --- Position ---
    /** Trame d'origine de la position : GGA, GNS, PASHR,POS, PTNL,GGK ou RMC. */
    var source: String? = null,
    var latitude: Double? = null,
    var longitude: Double? = null,
    /** Qualité normalisée sur l'échelle GGA (4 = RTK fixe, 5 = flottant...). */
    var qualiteFix: Int? = null,
    /** Valeur de qualité telle qu'envoyée par le récepteur (mode Ashtech, modes GNS...). */
    var qualiteBrute: String? = null,
    var heureUtc: String? = null,
    /** aaaa-mm-jj (RMC, ZDA ou GGK). */
    var dateUtc: String? = null,
    var hauteurOrthometriqueM: Double? = null,
    var separationGeoidaleM: Double? = null,
    var hauteurEllipsoidaleM: Double? = null,
    /** Altitude historique du pont (H + N pour GGA/GNS). */
    var altitudeM: Double? = null,
    /** ellipsoide | geoide | inconnue */
    var referenceAltitude: String? = null,
    // --- Satellites et DOP ---
    var satellitesUtilises: Int? = null,
    var satellitesVisibles: Int? = null,
    var satellitesVisiblesParSysteme: Map<String, Int> = emptyMap(),
    var prnUtilisesParSysteme: Map<String, List<String>> = emptyMap(),
    /** GSA : M = manuel, A = automatique. */
    var modeGsa: String? = null,
    /** GSA : 1 = pas de fix, 2 = 2D, 3 = 3D. */
    var typeFixGsa: Int? = null,
    var modeGns: String? = null,
    var hdop: Double? = null,
    var pdop: Double? = null,
    var vdop: Double? = null,
    var tdop: Double? = null,
    // --- Corrections différentielles / RTK ---
    var ageCorrectionS: Double? = null,
    var idStationBase: String? = null,
    // --- Précision (GST) ---
    var rmsResidusM: Double? = null,
    var ellipseDemiGrandAxeM: Double? = null,
    var ellipseDemiPetitAxeM: Double? = null,
    var ellipseOrientationDeg: Double? = null,
    var sigmaLatM: Double? = null,
    var sigmaLonM: Double? = null,
    var sigmaAltM: Double? = null,
    /** Précision horizontale MESURÉE = sqrt(sLat² + sLon²), fraîcheur 5 s. */
    var precisionM: Double? = null,
    var precisionAMs: Long = 0L,
    // --- Mouvement (RMC / VTG) ---
    var vitesseMs: Double? = null,
    var capDeg: Double? = null,
    var declinaisonMagnetiqueDeg: Double? = null,
    var statutRmc: String? = null,
    var modeRmc: String? = null,
    var mouvementAMs: Long = 0L,
    // --- Récepteur ---
    var modeleRecepteur: String? = null,
    var firmwareRecepteur: String? = null,
    var numeroSerieRecepteur: String? = null,
    var optionsRecepteur: String? = null,
    var portRecepteur: String? = null,
)
