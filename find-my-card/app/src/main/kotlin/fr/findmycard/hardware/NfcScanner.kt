package fr.findmycard.hardware

import android.app.Activity
import android.content.Context
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.IsoDep
import android.nfc.tech.TagTechnology
import android.os.Build
import android.os.Bundle
import fr.findmycard.core.PaymentCheck
import fr.findmycard.core.TagClassifier
import fr.findmycard.core.TagKind
import java.io.IOException
import java.util.concurrent.Executors

/** Position de l'antenne en fraction de la face avant (origine en haut à gauche, écran vers soi). */
data class AntennaSpot(val x: Float, val y: Float)

/**
 * Détection de présence par le mode lecteur NFC.
 *
 * L'identifiant de la puce (Tag.getId) n'est jamais lu, et aucune commande n'est envoyée à la
 * carte sauf si [confirmPayment] est activé (voir [PaymentCheck]).
 */
class NfcScanner(context: Context, private val listener: Listener) {
    /** Appelé depuis un thread de fond. */
    interface Listener {
        /** [payment] : true/false si la vérification a abouti, null si non demandée ou interrompue. */
        fun onContact(kind: TagKind, payment: Boolean?)
        fun onLost()
    }

    private val appContext = context.applicationContext
    private val adapter: NfcAdapter? = NfcAdapter.getDefaultAdapter(appContext)

    /** Un seul fil : les événements contact/perte restent dans l'ordre. */
    private val worker = Executors.newSingleThreadExecutor()

    @Volatile var confirmPayment = false

    /** Change à chaque démarrage/arrêt : un contact d'une session close est ignoré. */
    @Volatile private var generation = 0

    val hasNfc: Boolean get() = adapter != null
    val isEnabled: Boolean get() = adapter?.isEnabled == true

    /** Android 14+ et seulement si le fabricant a renseigné la position. */
    fun antennaSpots(): List<AntennaSpot> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return emptyList()
        val info = runCatching { adapter?.nfcAntennaInfo }.getOrNull() ?: return emptyList()
        val w = info.deviceWidth
        val h = info.deviceHeight
        if (w <= 0 || h <= 0) return emptyList()
        return info.availableNfcAntennas
            .map { AntennaSpot(it.locationX.toFloat() / w, it.locationY.toFloat() / h) }
            .filter { it.x in 0f..1f && it.y in 0f..1f }
    }

    fun start(activity: Activity): Boolean {
        val nfc = adapter?.takeIf { it.isEnabled } ?: return false
        val session = ++generation
        // Uniquement les types A et B (ceux des cartes bancaires) : le lecteur ne perd pas de
        // temps à chercher les autres technologies, et chaque point est interrogé plus souvent.
        val flags = NfcAdapter.FLAG_READER_NFC_A or
            NfcAdapter.FLAG_READER_NFC_B or
            NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK or
            NfcAdapter.FLAG_READER_NO_PLATFORM_SOUNDS
        val extras = Bundle().apply {
            putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, PRESENCE_DELAY_MS)
        }
        return runCatching {
            nfc.enableReaderMode(activity, { tag -> worker.execute { follow(tag, session) } }, flags, extras)
        }.isSuccess
    }

    fun stop(activity: Activity) {
        generation++
        runCatching { adapter?.disableReaderMode(activity) }
    }

    fun release() {
        generation++
        worker.shutdown()
    }

    private fun follow(tag: Tag, session: Int) {
        if (session != generation) return
        val kind = TagClassifier.classify(tag.techList.asList())
        val tech = openAnyTech(tag)
        val payment = if (kind == TagKind.SMARTCARD && confirmPayment) checkPayment(tech as? IsoDep) else null
        if (session != generation) {
            closeQuietly(tech)
            return
        }
        listener.onContact(kind, payment)
        // isConnected() déclenche un vrai contrôle de présence radio par le service NFC.
        while (session == generation && isPresent(tech)) Thread.sleep(PROBE_MS)
        closeQuietly(tech)
        if (session == generation) listener.onLost()
    }

    private fun openAnyTech(tag: Tag): TagTechnology? = runCatching {
        val tech: TagTechnology? = IsoDep.get(tag)
            ?: android.nfc.tech.NfcA.get(tag)
            ?: android.nfc.tech.NfcB.get(tag)
        tech?.also { it.connect() }
    }.getOrNull()

    // SecurityException : Android la lève si la puce a été perdue puis redécouverte entre-temps.
    private fun isPresent(tech: TagTechnology?): Boolean =
        tech != null && runCatching { tech.isConnected }.getOrDefault(false)

    private fun checkPayment(isoDep: IsoDep?): Boolean? = try {
        isoDep?.transceive(PaymentCheck.selectPpse())?.let(PaymentCheck::isPaymentEnvironmentThenWipe)
    } catch (_: IOException) {
        null
    } catch (_: RuntimeException) {
        null
    }

    private fun closeQuietly(tech: TagTechnology?) {
        runCatching { tech?.close() }
    }

    private companion object {
        const val PRESENCE_DELAY_MS = 125
        const val PROBE_MS = 80L
    }
}
