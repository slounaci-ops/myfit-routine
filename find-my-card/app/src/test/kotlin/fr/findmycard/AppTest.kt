package fr.findmycard

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.IsoDep
import android.os.Bundle
import android.os.Looper
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModelProvider
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import org.robolectric.shadows.ShadowIsoDep
import org.robolectric.shadows.ShadowNfcAdapter
import java.io.File
import java.time.Duration
import java.util.concurrent.CopyOnWriteArrayList

/** Puce factice, uniquement dans les tests : la présence est pilotée par [present]. */
@Implements(IsoDep::class)
class FakeIsoDep : ShadowIsoDep() {
    @Implementation public override fun connect() = Unit
    @Implementation public override fun close() = Unit
    @Implementation public override fun isConnected() = present
    @Implementation public override fun transceive(data: ByteArray): ByteArray {
        sent += data
        return byteArrayOf(0x6F, 0x00, 0x90.toByte(), 0x00)
    }

    companion object {
        @Volatile var present = false
        val sent = CopyOnWriteArrayList<ByteArray>()
    }
}

/** Parcours complets sur la vraie activité ; seul le matériel NFC est remplacé. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], qualifiers = "fr-w393dp-h851dp-xhdpi", shadows = [FakeIsoDep::class])
class AppTest {
    @get:Rule val compose = createEmptyComposeRule()

    private val context = ApplicationProvider.getApplicationContext<Context>()
    private lateinit var nfc: ShadowNfcAdapter
    private lateinit var scenario: ActivityScenario<MainActivity>

    @Before fun setUp() {
        FakeIsoDep.present = false
        FakeIsoDep.sent.clear()
        // AndroidX garde l'Application du premier test dans un singleton : sans cette remise à zéro,
        // les réglages d'un test survivraient dans les suivants.
        ViewModelProvider.AndroidViewModelFactory::class.java.getDeclaredField("_instance")
            .apply { isAccessible = true }.set(null, null)
        ShadowNfcAdapter.setNfcHardwareExists(true)
        shadowOf(context.packageManager).setSystemFeature(PackageManager.FEATURE_NFC, true)
    }

    @After fun tearDown() {
        FakeIsoDep.present = false
        if (::scenario.isInitialized) scenario.close()
    }

    private fun launch(nfcOn: Boolean = true) {
        scenario = ActivityScenario.launch(MainActivity::class.java)
        // Robolectric crée un adaptateur par appelant : on récupère celui de l'application.
        scenario.onActivity { nfc = shadowOf(adapterOf(ViewModelProvider(it)[SearchViewModel::class.java])) }
        nfc.setEnabled(nfcOn)
        context.sendBroadcast(Intent(NfcAdapter.ACTION_ADAPTER_STATE_CHANGED))
        shadowOf(Looper.getMainLooper()).idle()
        compose.waitForIdle()
    }

    private fun adapterOf(vm: SearchViewModel): NfcAdapter {
        fun read(owner: Any, name: String) =
            owner.javaClass.getDeclaredField(name).apply { isAccessible = true }.get(owner)!!
        return read(read(vm, "scanner"), "adapter") as NfcAdapter
    }

    private fun advance(ms: Long) {
        // Laisse le vrai fil NFC travailler, puis fait avancer l'horloge simulée.
        Thread.sleep(30)
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms))
        compose.waitForIdle()
    }

    private fun presentCard(vararg techs: Int = intArrayOf(NFC_A, ISO_DEP)) {
        FakeIsoDep.present = true
        val constructor = Tag::class.java.declaredConstructors.first { it.parameterCount == 6 }
        constructor.isAccessible = true
        val tag = constructor.newInstance(ByteArray(4), techs, Array(techs.size) { Bundle() }, 1, 0L, null) as Tag
        nfc.dispatchTagDiscovered(tag)
        waitForContact(true)
    }

    /** Le suivi de la puce vit sur un vrai fil : on attend l'événement, pas une durée. */
    private fun waitForContact(expected: Boolean) {
        val deadline = System.nanoTime() + 5_000_000_000
        var seen = false
        while (!seen && System.nanoTime() < deadline) {
            advance(100)
            scenario.onActivity {
                val state = ViewModelProvider(it)[SearchViewModel::class.java].state.value
                // Un test de portée réussi s'arrête de lui-même.
                seen = state.inContact == expected || state.lastRange?.detected == true
            }
        }
        assertTrue("contact attendu : $expected", seen)
    }

    private fun tap(text: String) {
        compose.onNodeWithText(text).performScrollTo().performClick()
        compose.waitForIdle()
    }

    private fun tab(text: String) {
        compose.onNodeWithText(text).performClick()
        compose.waitForIdle()
    }

    private fun shows(text: String) = compose.waitUntil(3_000) {
        shadowOf(Looper.getMainLooper()).idle()
        compose.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().size == 1
    }

    private fun hides(text: String) = compose.onNodeWithText(text, substring = true).assertDoesNotExist()

    private fun screenshot(name: String) = scenario.onActivity {
        val view = it.window.decorView
        val bitmap = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        view.draw(Canvas(bitmap))
        File("build/captures").apply { mkdirs() }.resolve("$name.png").outputStream()
            .use { out -> bitmap.compress(Bitmap.CompressFormat.PNG, 100, out) }
    }

    @Test fun `recherche, detection, perte, arret`() {
        launch()
        assertFalse("Aucune émission avant l'action de l'utilisateur", nfc.isInReaderMode)
        screenshot("1-accueil")

        tap("Lancer la recherche")
        assertTrue(nfc.isInReaderMode)
        shows("Recherche en cours")
        advance(2_000)
        hides("Carte à puce détectée")
        screenshot("2-recherche")

        presentCard()
        shows("Carte à puce détectée")
        advance(1_500)
        shows("100 %")
        screenshot("3-detection")
        assertTrue("Aucune commande envoyée à la carte par défaut", FakeIsoDep.sent.isEmpty())

        FakeIsoDep.present = false
        waitForContact(false)
        shows("Contact perdu")
        advance(3_500)
        hides("Stabilité du contact")

        tap("Arrêter")
        assertFalse(nfc.isInReaderMode)
    }

    @Test fun `le lecteur est coupe en arriere-plan`() {
        launch()
        tap("Lancer la recherche")
        assertTrue(nfc.isInReaderMode)
        scenario.moveToState(Lifecycle.State.STARTED)
        shadowOf(Looper.getMainLooper()).idle()
        assertFalse(nfc.isInReaderMode)
        scenario.moveToState(Lifecycle.State.RESUMED)
        compose.waitForIdle()
        assertTrue(nfc.isInReaderMode)
    }

    @Test fun `recherche guidee et historique persistant`() {
        launch()
        tab("Pièces")
        screenshot("4-pieces")
        tap("Entrée")
        screenshot("5-piece")
        compose.onAllNodesWithText("Inspecter")[0].performScrollTo().performClick()
        compose.waitForIdle()
        assertTrue(nfc.isInReaderMode)
        hides("C'est ma carte")
        tap("Rien trouvé ici")
        assertFalse(nfc.isInReaderMode)
        shows("passage rapide")

        compose.onAllNodesWithText("Inspecter")[0].performScrollTo().performClick()
        compose.waitForIdle()
        presentCard()
        screenshot("6-inspection")
        tap("C'est ma carte")

        scenario.close()
        launch()
        tab("Historique")
        shows("carte trouvée")
        shows("passage rapide")
        screenshot("7-historique")
    }

    @Test fun `la confirmation de paiement envoie une seule commande SELECT`() {
        launch()
        tab("Appareil")
        screenshot("8-appareil")
        compose.onNodeWithContentDescription("Reconnaître les cartes de paiement").performScrollTo().performClick()
        screenshot("9-laboratoire")
        tab("Radar")
        tap("Lancer la recherche")
        presentCard()
        shows("Carte de paiement détectée")
        assertEquals(1, FakeIsoDep.sent.size)
        assertEquals(0xA4.toByte(), FakeIsoDep.sent[0][1])
    }

    @Test fun `le test de portee n'enregistre qu'un vrai succes`() {
        launch()
        tab("Appareil")
        tap("Tester à 10 mm")
        advance(6_000)
        shows("Pas de détection à 10 mm")
        hides("Meilleur résultat")
        assertFalse(nfc.isInReaderMode)
        tap("Tester à 10 mm")
        presentCard()
        shows("Détectée à travers 10 mm")
        shows("Meilleur résultat sur ce téléphone : 10 mm")
    }

    @Test fun `NFC desactive`() {
        launch(nfcOn = false)
        shows("Le NFC est désactivé")
        compose.onNodeWithText("Lancer la recherche").assertIsNotEnabled()
    }

    @Test fun `l'application ne peut pas acceder a Internet`() {
        val info = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
        assertFalse(info.requestedPermissions.orEmpty().contains(Manifest.permission.INTERNET))
        assertTrue(info.requestedPermissions.orEmpty().contains(Manifest.permission.NFC))
    }

    private companion object {
        const val NFC_A = 1
        const val ISO_DEP = 3
    }
}
