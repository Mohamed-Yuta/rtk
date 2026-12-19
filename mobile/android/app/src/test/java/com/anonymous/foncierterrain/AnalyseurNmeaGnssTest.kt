package com.anonymous.foncierterrain

import com.anonymous.foncierterrain.AnalyseurNmeaGnss.Resultat
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Tests JVM de l'analyseur NMEA générique (aucun téléphone requis) :
 *   cd mobile/android && ./gradlew :app:testDebugUnitTest
 *
 * Les trames « SP60 » sont une capture réelle d'un Spectra SP60
 * (firmware 3.81), en intérieur donc sans fix. Les autres sont des trames
 * RTK remplies pour chaque famille (NMEA standard, Ashtech, Trimble).
 */
class AnalyseurNmeaGnssTest {

    private var horloge = 1_000_000L
    private fun analyseur() = AnalyseurNmeaGnss { horloge }

    /** Ajoute le checksum NMEA à un corps de trame (sans '$'). */
    private fun cs(corps: String): String {
        var c = 0
        corps.forEach { c = c xor it.code }
        return "$$corps*%02X".format(c)
    }

    private fun assertProche(attendu: Double, obtenu: Double?) {
        assertTrue("attendu $attendu, obtenu $obtenu", obtenu != null && Math.abs(obtenu - attendu) < 1e-6)
    }

    private fun fix(r: Resultat): DonneesGnss {
        assertTrue("Fix attendu, obtenu $r", r is Resultat.Fix)
        return (r as Resultat.Fix).donnees
    }

    // ------------------------------------------------------------------
    // Capture réelle SP60
    // ------------------------------------------------------------------

    private val tramesSp60 = listOf(
        "\$GPGST,,,,,,,,*57",
        "\$PASHR,POS,,0,,,,,,,,,,,,,,,*24",
        "\$PASHR,VCT,,,,,,,,,,,,,,0,,,*29",
        "\$PASHR,RCS,N,0,,1.00,0,1,*7A",
        "\$PASHR,SGP,0*2C",
        "\$PASHR,PWR,0,7.0,,2,,,1,,19,*33",
        "\$PASHR,RID,SP60,3.81,27/02/2019,10/11/2022,@1--------NGOBXY-JK--LR----S6--1-------,101861-01,6028500128*06",
        "\$PASHR,PRT,C,9*58",
    )

    @Test
    fun sp60_trames_reelles_acceptees_et_conservees() {
        val a = analyseur()
        val resultats = tramesSp60.map { a.traiter(it) }

        assertTrue(resultats.none { it is Resultat.Rejetee })
        val pos = resultats[1]
        assertTrue(pos is Resultat.SansPosition)
        assertEquals(0, (pos as Resultat.SansPosition).satellites)
        assertEquals(1, a.compteurPosition)
        assertEquals(1, a.compteurPositionSansFix)

        assertEquals(8, a.trames.size)
        assertEquals("PASHR,VCT,,,,,,,,,,,,,,0,,,".split(","), a.trames["PASHR,VCT"]!!.champs)
    }

    @Test
    fun sp60_identification_recepteur() {
        val a = analyseur()
        tramesSp60.forEach { a.traiter(it) }
        val d = a.instantane()
        assertEquals("SP60", d.modeleRecepteur)
        assertEquals("3.81", d.firmwareRecepteur)
        assertEquals("6028500128", d.numeroSerieRecepteur)
        assertEquals("C", d.portRecepteur)
    }

    @Test
    fun sp60_gga_activee_sans_fix() {
        assertTrue(analyseur().traiter("\$GPGGA,,,,,,0,0,,,M,,M,,*56") is Resultat.SansPosition)
        assertTrue(analyseur().traiter("\$GPZDA,,,,,,*48") is Resultat.Information)
    }

    // ------------------------------------------------------------------
    // Familles de trames de position
    // ------------------------------------------------------------------

    @Test
    fun ashtech_pos_rtk_fixe_avec_gst() {
        val a = analyseur()
        a.traiter(cs("GPGST,123519.00,0.8,0.012,0.009,45,0.010,0.008,0.020"))
        val d = fix(a.traiter(cs(
            "PASHR,POS,3,16,123520.00,3347.1234500,N,00731.7654300,W,55.100,1.0,0.0,0.0,0.0,1.2,0.7,0.9,0.6,0001",
        )))
        assertEquals(4, d.qualiteFix)
        assertEquals("3", d.qualiteBrute)
        assertProche(33 + 47.12345 / 60, d.latitude)
        assertProche(-(7 + 31.76543 / 60), d.longitude)
        assertEquals(16, d.satellitesUtilises)
        assertEquals(0.7, d.hdop!!, 0.0)
        assertEquals(1.2, d.pdop!!, 0.0)
        assertEquals(0.9, d.vdop!!, 0.0)
        assertEquals(0.6, d.tdop!!, 0.0)
        assertEquals(1.0, d.ageCorrectionS!!, 0.0)
        assertEquals("0001", d.idStationBase)
        assertProche(Math.sqrt(0.0001 + 0.000064), d.precisionM)
        assertEquals(0.020, d.sigmaAltM!!, 0.0)
        assertEquals(0.012, d.ellipseDemiGrandAxeM!!, 0.0)
        assertEquals(55.1, d.altitudeM!!, 0.0)
        assertEquals("inconnue", d.referenceAltitude)

        horloge += 6_000
        assertNull("précision périmée après 6 s", a.instantane().precisionM)
    }

    @Test
    fun gga_standard_et_trames_complementaires() {
        val a = analyseur()
        a.traiter(cs("GNRMC,123519.00,A,3347.1234567,N,00731.7654321,W,1.944,90.0,181226,1.5,W,R"))
        val dFix = fix(a.traiter(cs(
            "GNGGA,123519.00,3347.1234567,N,00731.7654321,W,5,18,0.7,55.123,M,-30.1,M,2.0,0007",
        )))
        assertEquals(5, dFix.qualiteFix)

        a.traiter(cs("GPGSV,3,1,11,01,40,083,46"))
        a.traiter(cs("GLGSV,2,1,07,65,40,083,46"))
        a.traiter(cs("GNGSA,A,3,01,02,12,,,,,,,,,,1.5,0.7,1.3,1"))
        a.traiter(cs("GNGSA,A,3,65,66,,,,,,,,,,,1.5,0.7,1.3,2"))
        a.traiter(cs("GNZDA,123520.00,18,12,2026,00,00"))
        val d = a.instantane()

        assertEquals(55.123, d.hauteurOrthometriqueM!!, 0.0)
        assertEquals(-30.1, d.separationGeoidaleM!!, 0.0)
        assertProche(25.023, d.hauteurEllipsoidaleM)
        assertEquals("ellipsoide", d.referenceAltitude)
        assertEquals(2.0, d.ageCorrectionS!!, 0.0)
        assertEquals("0007", d.idStationBase)
        assertProche(1.944 * 0.514444, d.vitesseMs)
        assertEquals(90.0, d.capDeg!!, 0.0)
        assertEquals(-1.5, d.declinaisonMagnetiqueDeg!!, 0.0)
        assertEquals(18, d.satellitesVisibles)
        assertEquals(7, d.satellitesVisiblesParSysteme["GLONASS"])
        // Identifiant NMEA 4.10 traduit avec le même nommage que GSV.
        assertEquals(listOf("01", "02", "12"), d.prnUtilisesParSysteme["GPS"])
        assertEquals(listOf("65", "66"), d.prnUtilisesParSysteme["GLONASS"])
        assertEquals(1.5, d.pdop!!, 0.0)
        assertEquals(3, d.typeFixGsa)
        assertEquals("2026-12-18", d.dateUtc)
    }

    @Test
    fun source_prioritaire_masque_les_autres_puis_expire() {
        val a = analyseur()
        a.traiter(cs("GNGGA,123519.00,3347.1234567,N,00731.7654321,W,4,18,0.7,55.1,M,-30.1,M,1.0,0007"))
        val pos = cs("PASHR,POS,3,16,123520.00,3000.0,N,00700.0,W,55.100,1.0,0.0,0.0,0.0,1.2,0.7,0.9,0.6,0001")

        assertTrue("POS masqué tant que GGA est frais", a.traiter(pos) is Resultat.Information)
        assertProche(33 + 47.1234567 / 60, a.instantane().latitude)

        horloge += 6_000
        val d = fix(a.traiter(pos))
        assertEquals("PASHR,POS", d.source)
        assertProche(30.0, d.latitude)
    }

    @Test
    fun trimble_ggk_et_gns() {
        val d = fix(analyseur().traiter(cs(
            "PTNL,GGK,123521.00,121826,3347.1234400,N,00731.7654200,W,3,12,1.1,EHT55.200,M",
        )))
        assertEquals(4, d.qualiteFix)
        assertEquals(55.2, d.hauteurEllipsoidaleM!!, 0.0)
        assertEquals("ellipsoide", d.referenceAltitude)
        assertEquals("2026-12-18", d.dateUtc)

        val ggkFlottant = fix(analyseur().traiter(cs(
            "PTNL,GGK,123521.00,121826,3347.1234400,N,00731.7654200,W,6,12,1.1,EHT55.200,M",
        )))
        assertEquals("GGK 6 (flottant réseau) -> 5", 5, ggkFlottant.qualiteFix)

        val gns = fix(analyseur().traiter(cs(
            "GNGNS,123522.00,3347.12343,N,00731.76541,W,RRFN,20,0.6,55.0,-30.1,1.0,0001",
        )))
        assertEquals("GNS RRFN -> meilleur mode = RTK fixe", 4, gns.qualiteFix)
    }

    // ------------------------------------------------------------------
    // Robustesse
    // ------------------------------------------------------------------

    @Test
    fun checksum_faux_rejete() {
        val a = analyseur()
        assertTrue(a.traiter("\$GPGGA,1,2,3*00") is Resultat.Rejetee)
        assertEquals(1, a.compteurCorrompues)
        assertTrue(a.traiter("pas du NMEA") is Resultat.Rejetee)
    }

    @Test
    fun coordonnees_invalides_ignorees() {
        val a = analyseur()
        // Minutes >= 60 : position rejetée, la trame compte comme « sans fix ».
        assertTrue(a.traiter(cs("GPGGA,1,3360.0000,N,00731.0,W,1,8,1.0,10,M,0,M,,")) is Resultat.SansPosition)
        // Latitude > 90.
        assertTrue(a.traiter(cs("GPGGA,1,9130.0000,N,00731.0,W,1,8,1.0,10,M,0,M,,")) is Resultat.SansPosition)
    }

    @Test
    fun extraction_trame_prend_le_dernier_dollar() {
        val gga = cs("GPGGA,,,,,,0,0,,,M,,M,,")
        // Fin de trame tronquée suivie d'une trame complète sur la même ligne.
        assertEquals(gga, AnalyseurNmeaGnss.extraireTrame("PASHR,POS,3,1*7F\u0000\u0001$gga".replaceFirst("PASHR", "\$PASHR")))
        assertEquals(gga, AnalyseurNmeaGnss.extraireTrame("\u00b5b\u0001$gga"))
        assertEquals("!AIVDM,1", AnalyseurNmeaGnss.extraireTrame("xx!AIVDM,1"))
        assertNull(AnalyseurNmeaGnss.extraireTrame("binaire sans debut de trame"))
    }
}
