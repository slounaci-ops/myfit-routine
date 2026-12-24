package fr.findmycard.core

import kotlin.math.ceil

/**
 * Une zone à balayer. [pathCm] est une estimation de la longueur totale à parcourir avec
 * l'antenne ; elle sert à proposer une durée de balayage réaliste.
 */
data class Zone(val id: String, val name: String, val tip: String, val pathCm: Int) {
    val recommendedSeconds: Int get() = ceil(pathCm / SWEEP_SPEED_CM_S).toInt()

    companion object {
        /** Tache utile ≈ 4 cm, détection ≈ 0,5 s : au-delà de 8 cm/s on risque de rater la carte. */
        const val SWEEP_SPEED_CM_S = 8.0
    }
}

data class Room(val id: String, val name: String, val zones: List<Zone>)

object SearchPlan {
    val rooms: List<Room> = listOf(
        Room("vetements", "Vêtements et sacs", listOf(
            Zone("manteaux", "Manteaux et vestes", "Collez le téléphone sur chaque poche, y compris les poches intérieures et la doublure.", 200),
            Zone("pantalons", "Pantalons et jeans", "Passez sur les quatre poches, puis le long des coutures. Pensez au linge sale.", 160),
            Zone("sacs", "Sacs et sacs à dos", "Videz les objets métalliques, puis plaquez le téléphone sur chaque compartiment.", 240),
            Zone("portefeuille", "Anciens portefeuilles", "Présentez chaque rabat séparément : plusieurs cartes superposées se gênent.", 60),
        )),
        Room("salon", "Salon", listOf(
            Zone("canape-fentes", "Fentes du canapé", "Glissez le téléphone dans les fentes, le dos contre l'assise puis contre le dossier.", 400),
            Zone("canape-coussins", "Sous les coussins", "Retirez les coussins : un coussin épais dépasse la portée. Balayez la structure nue.", 480),
            Zone("canape-dessous", "Sous le canapé", "Regardez d'abord avec une lampe, puis balayez sous la toile de fond.", 240),
            Zone("table-basse", "Table basse et magazines", "Passez à plat sur les piles de papiers, par tranches de 2 cm.", 160),
            Zone("tapis", "Bords du tapis", "Soulevez les bords ou balayez lentement, téléphone à plat.", 400),
        )),
        Room("entree", "Entrée", listOf(
            Zone("vide-poche", "Vide-poche et console", "Sortez les clés et les pièces : le métal bloque le champ NFC.", 60),
            Zone("chaussures", "Meuble à chaussures", "Vérifiez l'intérieur et l'arrière du meuble.", 160),
            Zone("courrier", "Courrier et papiers", "Balayez les enveloppes par petites piles.", 120),
        )),
        Room("chambre", "Chambre", listOf(
            Zone("draps", "Draps et couette", "Étalez le tissu en une seule épaisseur et balayez en bandes.", 800),
            Zone("lit-bords", "Bords et dessous du lit", "Le matelas est trop épais pour être traversé : passez entre matelas et sommier.", 400),
            Zone("chevet", "Table de chevet", "Ouvrez les tiroirs et vérifiez derrière le meuble.", 100),
            Zone("tiroirs", "Tiroirs et commode", "Posez le téléphone directement sur le contenu, pas sous le tiroir.", 320),
        )),
        Room("cuisine", "Cuisine", listOf(
            Zone("plan-travail", "Plan de travail", "Déplacez les objets métalliques avant de balayer.", 320),
            Zone("tiroir-divers", "Tiroir à bazar", "Écartez piles, clés et ustensiles, puis balayez couche par couche.", 100),
            Zone("sacs-courses", "Sacs de courses", "Vérifiez le fond des sacs et les tickets de caisse.", 120),
            Zone("poubelle", "Poubelle et recyclage", "Balayez l'extérieur du sac en le comprimant doucement.", 160),
        )),
        Room("bureau", "Bureau", listOf(
            Zone("papiers", "Piles de papiers", "Balayez par tranches de 2 cm maximum.", 240),
            Zone("clavier", "Ordinateur et clavier", "Regardez sous le clavier et le tapis de souris, là où l'on paie en ligne.", 80),
            Zone("bureau-tiroirs", "Tiroirs", "Méfiez-vous des tiroirs métalliques : balayez toujours l'intérieur.", 240),
            Zone("livres", "Livres et carnets", "Une carte sert souvent de marque-page : passez sur chaque couverture.", 240),
        )),
        Room("salle-de-bain", "Salle de bain et buanderie", listOf(
            Zone("panier-linge", "Panier à linge", "Vérifiez chaque poche. Ne comptez pas sur une détection à travers toute la pile.", 240),
            Zone("lave-linge", "Lave-linge et sèche-linge", "Le tambour en métal bloque le signal : inspectez le joint à la main.", 80),
        )),
        Room("voiture", "Voiture", listOf(
            Zone("sieges", "Entre les sièges", "Glissez le téléphone le long des rails, sans forcer.", 200),
            Zone("rangements", "Portières et console", "Videz les bacs, puis balayez leur fond.", 160),
        )),
    )

    fun room(id: String): Room? = rooms.find { it.id == id }
    fun zone(roomId: String, zoneId: String): Zone? = room(roomId)?.zones?.find { it.id == zoneId }
}

/** Cumule uniquement le temps où le NFC scrute ET où le téléphone bouge vraiment. */
class SweepTimer {
    var effectiveMs: Long = 0
        private set

    fun tick(dtMs: Long, scanning: Boolean, moving: Boolean) {
        if (scanning && moving && dtMs > 0) effectiveMs += dtMs
    }

    fun progress(zone: Zone): Float =
        (effectiveMs / 1000f / zone.recommendedSeconds).coerceIn(0f, 1f)
}
