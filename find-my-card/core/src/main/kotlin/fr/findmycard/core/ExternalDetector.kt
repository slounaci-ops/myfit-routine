package fr.findmycard.core

/**
 * Trame BLE du détecteur externe (voir firmware/README.md), 7 octets :
 * version | drapeaux | AGC (u16 LE) | référence AGC (u16 LE) | séquence
 */
data class DetectorFrame(
    val typeA: Boolean,
    val typeB: Boolean,
    val calibrating: Boolean,
    val fault: Boolean,
    val agc: Int,
    val baseline: Int,
    val sequence: Int,
) {
    /** Une puce a répondu : seule information qui vaut détection. */
    val cardAnswered: Boolean get() = !fault && (typeA || typeB)

    /** Mesure brute, sans unité. Le métal la fait varier aussi. Null si non exploitable. */
    val loadShift: Int? get() = if (calibrating || fault) null else agc - baseline

    companion object {
        const val SERVICE_UUID = "7f4d0001-5c1b-4f6e-9d0a-2f6b8c3e1a50"
        const val NOTIFY_UUID = "7f4d0002-5c1b-4f6e-9d0a-2f6b8c3e1a50"
        const val VERSION = 1
        const val SIZE = 7

        fun parse(b: ByteArray): DetectorFrame? {
            if (b.size != SIZE || b[0].toInt() != VERSION) return null
            val flags = b[1].toInt()
            fun u16(i: Int) = (b[i].toInt() and 0xFF) or ((b[i + 1].toInt() and 0xFF) shl 8)
            return DetectorFrame(
                typeA = flags and 1 != 0,
                typeB = flags and 2 != 0,
                calibrating = flags and 4 != 0,
                fault = flags and 8 != 0,
                agc = u16(2),
                baseline = u16(4),
                sequence = b[6].toInt() and 0xFF,
            )
        }
    }
}
