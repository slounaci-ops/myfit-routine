package fr.findmycard.core

enum class Outcome { NOTHING, FOUND }

/** Aucune donnée issue de la puce n'est présente ici, par construction. */
data class Inspection(
    val roomId: String,
    val zoneId: String,
    val at: Long,
    val outcome: Outcome,
    val effectiveSeconds: Int,
) {
    val thorough: Boolean
        get() = effectiveSeconds >= (SearchPlan.zone(roomId, zoneId)?.recommendedSeconds ?: 0)
}

/** Format texte minimal : une inspection par ligne. Une ligne illisible est ignorée. */
object HistoryCodec {
    fun encode(items: List<Inspection>): String =
        items.joinToString("\n") { "${it.roomId}|${it.zoneId}|${it.at}|${it.outcome}|${it.effectiveSeconds}" }

    fun decode(text: String): List<Inspection> = text.lineSequence().mapNotNull { line ->
        val p = line.split('|')
        if (p.size != 5 || SearchPlan.zone(p[0], p[1]) == null) return@mapNotNull null
        Inspection(
            p[0], p[1],
            p[2].toLongOrNull() ?: return@mapNotNull null,
            Outcome.entries.find { it.name == p[3] } ?: return@mapNotNull null,
            p[4].toIntOrNull() ?: return@mapNotNull null,
        )
    }.toList()
}

/** Dernière inspection de chaque zone. */
fun List<Inspection>.latestByZone(): Map<Pair<String, String>, Inspection> =
    groupBy { it.roomId to it.zoneId }.mapValues { (_, v) -> v.maxBy { it.at } }
