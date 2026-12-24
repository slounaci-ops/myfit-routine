package fr.findmycard.core

enum class ContactLevel { NONE, PARTIAL, STABLE }

/**
 * Résume la qualité du lien radio à partir du seul fait mesurable sur un téléphone :
 * « la puce répond » / « la puce ne répond plus ».
 *
 * [stability] est la part du temps en contact sur la fenêtre récente. Ce n'est NI une distance,
 * NI une direction : une carte immobile à 5 mm et une autre à 20 mm donnent toutes deux 100 %.
 */
class ContactTracker(private val windowMs: Long = 3_000) {
    private data class Edge(val at: Long, val inContact: Boolean)

    private val edges = ArrayDeque<Edge>()

    val inContact: Boolean get() = edges.lastOrNull()?.inContact == true

    fun onContact(now: Long) = push(now, true)
    fun onLost(now: Long) = push(now, false)
    fun reset() = edges.clear()

    private fun push(now: Long, contact: Boolean) {
        if (inContact == contact) return
        edges.addLast(Edge(now, contact))
    }

    /** null tant qu'il n'y a pas eu de contact dans la fenêtre. */
    fun stability(now: Long): Float? {
        val start = now - windowMs
        // On conserve la dernière transition antérieure à la fenêtre : elle fixe l'état initial.
        while (edges.size > 1 && edges[1].at <= start) edges.removeFirst()
        val first = edges.firstOrNull() ?: return null
        if (edges.size == 1 && !first.inContact && first.at <= start) return null
        val from = maxOf(start, first.at)
        val span = now - from
        if (span <= 0) return if (inContact) 1f else 0f
        var contactMs = 0L
        edges.forEachIndexed { i, e ->
            if (e.inContact) {
                val end = edges.getOrNull(i + 1)?.at ?: now
                contactMs += (end - maxOf(e.at, from)).coerceAtLeast(0)
            }
        }
        return (contactMs.toFloat() / span).coerceIn(0f, 1f)
    }

    fun level(now: Long): ContactLevel {
        val s = stability(now) ?: return ContactLevel.NONE
        val since = edges.last().takeIf { it.inContact }?.let { now - it.at } ?: 0
        return if (s >= 0.9f && since >= STABLE_AFTER_MS) ContactLevel.STABLE else ContactLevel.PARTIAL
    }

    companion object { const val STABLE_AFTER_MS = 1_000L }
}
