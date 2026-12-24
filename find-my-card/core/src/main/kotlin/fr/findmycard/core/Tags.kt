package fr.findmycard.core

/** Ce que l'on peut affirmer d'une puce sans lire son contenu. */
enum class TagKind {
    /** ISO 14443-4 (ISO-DEP) : cartes bancaires, mais aussi transport, badges, passeports. */
    SMARTCARD,

    /** Puce NFC d'un autre type (étiquette, badge mémoire…) : pas une carte bancaire. */
    OTHER,
}

object TagClassifier {
    fun classify(techList: Collection<String>): TagKind =
        if (techList.any { it.endsWith(".IsoDep") }) TagKind.SMARTCARD else TagKind.OTHER
}

/**
 * Confirmation facultative qu'une puce ISO-DEP est une carte de paiement.
 *
 * On sélectionne l'annuaire de paiement (PPSE) et on ne regarde QUE le mot d'état final.
 * Aucune application bancaire n'est ouverte, aucun enregistrement (numéro, date, nom) n'est
 * demandé, aucun cryptogramme n'est généré : ce n'est pas une transaction.
 */
object PaymentCheck {
    fun selectPpse(): ByteArray =
        byteArrayOf(0x00, 0xA4.toByte(), 0x04, 0x00, 0x0E) +
            "2PAY.SYS.DDF01".toByteArray(Charsets.US_ASCII) + byteArrayOf(0x00)

    /** Lit le mot d'état puis efface la réponse, quel que soit le résultat. */
    fun isPaymentEnvironmentThenWipe(response: ByteArray): Boolean {
        val n = response.size
        val ok = n >= 2 && response[n - 2] == 0x90.toByte() && response[n - 1] == 0x00.toByte()
        response.fill(0)
        return ok
    }
}
