package fr.findmycard.core

import org.junit.Assert.*
import org.junit.Test

class CoreTest {
    @Test fun `une carte bancaire est une puce IsoDep, une etiquette non`() {
        assertEquals(TagKind.SMARTCARD, TagClassifier.classify(listOf("android.nfc.tech.NfcA", "android.nfc.tech.IsoDep")))
        assertEquals(TagKind.SMARTCARD, TagClassifier.classify(listOf("android.nfc.tech.IsoDep", "android.nfc.tech.NfcB")))
        assertEquals(TagKind.OTHER, TagClassifier.classify(listOf("android.nfc.tech.NfcA", "android.nfc.tech.MifareUltralight")))
    }

    @Test fun `la commande PPSE est un simple SELECT`() {
        val hex = PaymentCheck.selectPpse().joinToString("") { "%02X".format(it) }
        assertEquals("00A404000E325041592E5359532E444446303100", hex)
    }

    @Test fun `seul le mot d'etat est utilise et la reponse est effacee`() {
        val ok = byteArrayOf(0x6F, 0x10, 0x22, 0x90.toByte(), 0x00)
        assertTrue(PaymentCheck.isPaymentEnvironmentThenWipe(ok))
        assertTrue(ok.all { it == 0.toByte() })
        val absent = byteArrayOf(0x6A, 0x82.toByte())
        assertFalse(PaymentCheck.isPaymentEnvironmentThenWipe(absent))
        assertTrue(absent.all { it == 0.toByte() })
        assertFalse(PaymentCheck.isPaymentEnvironmentThenWipe(byteArrayOf()))
    }

    @Test fun `aucun contact, aucun indicateur`() {
        val t = ContactTracker()
        assertNull(t.stability(5_000))
        assertEquals(ContactLevel.NONE, t.level(5_000))
    }

    @Test fun `contact continu puis perte puis oubli`() {
        val t = ContactTracker()
        t.onContact(1_000)
        assertEquals(ContactLevel.PARTIAL, t.level(1_200))
        assertEquals(ContactLevel.STABLE, t.level(3_000))
        assertEquals(1f, t.stability(60_000)!!, 0.001f)
        t.onLost(60_000)
        assertEquals(0.5f, t.stability(61_500)!!, 0.01f)
        assertEquals(ContactLevel.PARTIAL, t.level(61_500))
        assertEquals(ContactLevel.NONE, t.level(63_001))
    }

    @Test fun `contact intermittent jamais annonce comme stable`() {
        val t = ContactTracker()
        for (i in 0 until 10) { t.onContact(i * 400L); t.onLost(i * 400L + 200) }
        assertEquals(0.5f, t.stability(4_000)!!, 0.05f)
        assertEquals(ContactLevel.PARTIAL, t.level(3_750))
    }

    @Test fun `le plan est coherent`() {
        assertEquals(SearchPlan.rooms.size, SearchPlan.rooms.map { it.id }.toSet().size)
        SearchPlan.rooms.forEach { r ->
            assertTrue(r.zones.isNotEmpty())
            assertEquals(r.zones.size, r.zones.map { it.id }.toSet().size)
            r.zones.forEach { assertTrue("${it.id}", it.recommendedSeconds in 5..120) }
        }
    }

    @Test fun `un telephone pose ne fait pas avancer le balayage`() {
        val zone = Zone("z", "z", "", 80)
        val s = SweepTimer()
        repeat(100) { s.tick(100, scanning = true, moving = false) }
        repeat(100) { s.tick(100, scanning = false, moving = true) }
        assertEquals(0f, s.progress(zone), 0f)
        repeat(50) { s.tick(100, scanning = true, moving = true) }
        assertEquals(0.5f, s.progress(zone), 0.001f)
    }

    @Test fun `historique aller-retour et lignes corrompues ignorees`() {
        val a = Inspection("salon", "tapis", 10, Outcome.NOTHING, 5)
        val b = Inspection("salon", "tapis", 20, Outcome.FOUND, 90)
        assertEquals(listOf(a, b), HistoryCodec.decode(HistoryCodec.encode(listOf(a, b))))
        assertEquals(listOf(a), HistoryCodec.decode("n'importe quoi\nsalon|tapis|x|FOUND|1\nsalon|inconnue|1|FOUND|1\n" + HistoryCodec.encode(listOf(a))))
        assertTrue(HistoryCodec.decode("").isEmpty())
        assertEquals(b, listOf(b, a).latestByZone()["salon" to "tapis"])
        assertFalse(a.thorough)
        assertTrue(b.thorough)
    }

    @Test fun `mouvement`() {
        val m = MotionMeter()
        repeat(100) { m.add(0.02f, 0.02f, 0.02f) }
        assertEquals(Motion.STILL, m.current)
        repeat(100) { m.add(0.5f, 0.3f, 0f) }
        assertEquals(Motion.SWEEPING, m.current)
        repeat(100) { m.add(4f, 4f, 0f) }
        assertEquals(Motion.TOO_FAST, m.current)
    }

    @Test fun `anomalie magnetique seulement apres etalonnage`() {
        val m = MagneticAnomaly(10)
        repeat(10) { assertNull(m.add(30f, 0f, 40f)) }
        assertEquals(0f, m.add(0f, 50f, 0f)!!, 0.01f)
        assertEquals(30f, m.add(0f, 80f, 0f)!!, 0.01f)
    }

    @Test fun `compatibilite sans NFC`() {
        val f = DeviceFacts(false, false, false, false, true, true, true)
        assertFalse(Compatibility.canSearch(f))
        assertEquals(Check.FAILED, Compatibility.evaluate(f).first().status)
        // La lecture d'une carte n'est jamais supposée acquise.
        assertEquals(Check.UNKNOWN, Compatibility.evaluate(f.copy(hasNfc = true, nfcEnabled = true))[2].status)
    }

    @Test fun `trame du detecteur externe`() {
        val f = DetectorFrame.parse(byteArrayOf(1, 1, 0x2C, 0x01, 0x90.toByte(), 0x01, 0xFF.toByte()))!!
        assertTrue(f.cardAnswered)
        assertEquals(300, f.agc)
        assertEquals(-100, f.loadShift)
        assertEquals(255, f.sequence)
        assertNull(DetectorFrame.parse(byteArrayOf(2, 1, 0, 0, 0, 0, 0)))
        assertNull(DetectorFrame.parse(byteArrayOf(1, 1)))
        val fault = DetectorFrame.parse(byteArrayOf(1, 9, 0, 0, 0, 0, 0))!!
        assertFalse(fault.cardAnswered)
        assertNull(fault.loadShift)
    }
}
