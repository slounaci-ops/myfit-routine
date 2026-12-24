package fr.findmycard.core

enum class Check { OK, WARNING, FAILED, UNKNOWN }

data class CheckLine(val title: String, val detail: String, val status: Check)

data class DeviceFacts(
    val hasNfc: Boolean,
    val nfcEnabled: Boolean,
    /** true uniquement après la lecture réelle d'une puce ISO-DEP sur cet appareil. */
    val cardSeen: Boolean,
    val antennaKnown: Boolean,
    val hasVibrator: Boolean,
    val hasLinearAcceleration: Boolean,
    val hasMagnetometer: Boolean,
)

object Compatibility {
    fun evaluate(f: DeviceFacts): List<CheckLine> = listOf(
        CheckLine(
            "Puce NFC",
            if (f.hasNfc) "Lecteur NFC présent." else "Ce téléphone n'a pas de NFC : la recherche est impossible sans détecteur externe.",
            if (f.hasNfc) Check.OK else Check.FAILED,
        ),
        CheckLine(
            "NFC activé",
            when {
                !f.hasNfc -> "Sans objet."
                f.nfcEnabled -> "Le NFC est activé."
                else -> "Activez le NFC dans les réglages du téléphone."
            },
            if (f.hasNfc && f.nfcEnabled) Check.OK else Check.FAILED,
        ),
        CheckLine(
            "Lecture réelle d'une carte",
            if (f.cardSeen) "Une carte à puce a bien été détectée sur ce téléphone."
            else "À vérifier : lancez le test et posez une autre carte sans contact au dos du téléphone.",
            if (f.cardSeen) Check.OK else Check.UNKNOWN,
        ),
        CheckLine(
            "Position de l'antenne",
            if (f.antennaKnown) "Fournie par le fabricant et affichée sur le schéma."
            else "Non communiquée par ce téléphone. Repérez-la avec le test de portée.",
            if (f.antennaKnown) Check.OK else Check.WARNING,
        ),
        CheckLine(
            "Vibreur",
            if (f.hasVibrator) "Disponible." else "Absent : seule l'alerte sonore fonctionnera.",
            if (f.hasVibrator) Check.OK else Check.WARNING,
        ),
        CheckLine(
            "Capteur de mouvement",
            if (f.hasLinearAcceleration) "Disponible pour vérifier que vous balayez réellement."
            else "Absent : la durée de balayage sera comptée sans contrôle du mouvement.",
            if (f.hasLinearAcceleration) Check.OK else Check.WARNING,
        ),
        CheckLine(
            "Magnétomètre (expérimental)",
            if (f.hasMagnetometer) "Disponible pour le laboratoire." else "Absent. Sans effet sur la recherche NFC.",
            if (f.hasMagnetometer) Check.OK else Check.WARNING,
        ),
    )

    fun canSearch(f: DeviceFacts) = f.hasNfc && f.nfcEnabled
}
