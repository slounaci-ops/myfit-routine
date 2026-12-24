package fr.findmycard.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import fr.findmycard.Mode
import fr.findmycard.UiState
import fr.findmycard.core.ContactLevel
import fr.findmycard.core.Inspection
import fr.findmycard.core.Motion
import fr.findmycard.core.Outcome
import fr.findmycard.core.Room
import fr.findmycard.core.SearchPlan
import fr.findmycard.core.TagKind
import fr.findmycard.core.latestByZone
import java.text.DateFormat
import java.util.Date
import kotlin.math.roundToInt

private fun UiState.mood() = when {
    !fieldOn -> RadarMood.OFF
    level == ContactLevel.NONE -> RadarMood.SEARCHING
    kind == TagKind.OTHER -> RadarMood.OTHER_TAG
    else -> RadarMood.CARD
}

private fun UiState.headline(): Pair<String, String> = when {
    !scanning -> "Prêt à chercher" to "Le téléphone doit passer à quelques millimètres ou centimètres de la carte."
    !fieldOn -> "Démarrage du NFC" to "Un instant."
    level == ContactLevel.NONE -> when (motion) {
        null, Motion.STILL -> "Recherche en cours" to "Déplacez lentement le dos du téléphone au contact des objets."
        Motion.TOO_FAST -> "Plus doucement" to "Le geste est trop brusque : une carte pourrait passer inaperçue."
        Motion.SWEEPING -> "Recherche en cours" to "Bon rythme. Gardez le téléphone à plat contre la surface."
    }
    kind == TagKind.OTHER -> "Puce NFC détectée" to "Ce type de puce n'est pas celui d'une carte bancaire."
    payment == true -> "Carte de paiement détectée" to "Elle est tout près du dos du téléphone."
    payment == false -> "Carte à puce détectée" to "Elle ne se présente pas comme une carte de paiement : badge, transport ou identité."
    else -> "Carte à puce détectée" to "Tout près du dos du téléphone. Une carte de transport ou un badge réagit de la même façon."
}

@Composable
private fun Status(state: UiState) {
    val (title, detail) = state.headline()
    Column(
        Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(title, style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
        Text(detail, style = MaterialTheme.typography.bodyLarge, color = Palette.muted, textAlign = TextAlign.Center)
    }
}

/** Seul indicateur de proximité honnête : la puce répond-elle, et répond-elle sans interruption ? */
@Composable
private fun ContactPanel(state: UiState) {
    val stability = state.stability ?: return
    Panel {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Stabilité du contact", style = MaterialTheme.typography.titleMedium)
            Text("${(stability * 100).roundToInt()} %", style = MaterialTheme.typography.titleMedium)
        }
        LinearProgressIndicator(
            progress = { stability },
            modifier = Modifier.fillMaxWidth(),
            color = if (state.level == ContactLevel.STABLE) Palette.green else Palette.amber,
            trackColor = Palette.line, drawStopIndicator = {},
        )
        Muted(
            when {
                !state.inContact -> "Contact perdu à l'instant. Revenez doucement en arrière."
                state.level == ContactLevel.STABLE -> "La puce répond sans interruption. Cherchez sous le dos du téléphone."
                else -> "La puce vient de répondre. Ne bougez plus."
            } + " Ce n'est pas une mesure de distance.",
        )
        if (state.contactAtStart) {
            Muted("Détection dès le démarrage : vérifiez qu'aucune carte n'est rangée dans votre coque.", color = Palette.amber)
        }
    }
}

@Composable
fun NfcProblem(state: UiState, onOpenNfcSettings: () -> Unit) {
    if (state.hasNfc && state.nfcEnabled) return
    Panel {
        if (!state.hasNfc) {
            Text("Ce téléphone n'a pas de NFC", style = MaterialTheme.typography.titleMedium)
            Muted("Il ne peut pas détecter de carte seul. Les pièces et l'historique restent utilisables pour une recherche visuelle.")
        } else {
            Text("Le NFC est désactivé", style = MaterialTheme.typography.titleMedium)
            Muted("Activez-le pour lancer une recherche.")
            MainButton("Ouvrir les réglages NFC", onClick = onOpenNfcSettings)
        }
    }
}

@Composable
fun RadarScreen(state: UiState, onStart: () -> Unit, onStop: () -> Unit, onOpenNfcSettings: () -> Unit) =
    Page("Find My Card") {
        val active = state.mode == Mode.FreeSearch
        Box(Modifier.fillMaxWidth().padding(vertical = 8.dp), contentAlignment = Alignment.Center) {
            Radar(state.mood(), Modifier.widthIn(max = 320.dp).fillMaxWidth(0.86f).aspectRatio(1f))
        }
        Status(state)
        if (active) {
            ContactPanel(state)
            MainButton("Arrêter", secondary = true, onClick = onStop)
        } else {
            NfcProblem(state, onOpenNfcSettings)
            MainButton("Lancer la recherche", enabled = state.nfcEnabled, onClick = onStart)
        }
        if (state.sound && state.muted) {
            Muted("Le volume multimédia est à zéro : vous n'entendrez pas l'alerte.", color = Palette.amber)
        }
        Panel {
            Row(horizontalArrangement = Arrangement.spacedBy(18.dp), verticalAlignment = Alignment.CenterVertically) {
                if (state.antennas.isNotEmpty()) AntennaDiagram(state.antennas)
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Où est l'antenne ?", style = MaterialTheme.typography.titleMedium)
                    Muted(antennaAdvice(state.antennas))
                    state.measuredRangeMm?.let { Muted("Portée constatée sur ce téléphone : $it mm.", color = Palette.text) }
                }
            }
        }
        Muted("Le faisceau indique que le lecteur est actif. Le NFC ne donne ni direction ni distance.")
    }

@Composable
fun RoomsScreen(history: List<Inspection>, onOpen: (Room) -> Unit) = Page("Pièces") {
    val latest = history.latestByZone()
    Text(
        "Commencez par le dernier endroit où vous avez utilisé la carte.",
        style = MaterialTheme.typography.bodyLarge, color = Palette.muted,
    )
    Panel {
        SearchPlan.rooms.forEachIndexed { i, room ->
            if (i > 0) HorizontalDivider(color = Palette.line)
            val done = room.zones.count { latest[room.id to it.id] != null }
            Row(
                Modifier.fillMaxWidth().clickable { onOpen(room) }.padding(vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(room.name, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                Muted(
                    if (done == room.zones.size) "Terminée" else "$done sur ${room.zones.size}",
                    color = if (done == room.zones.size) Palette.green else Palette.muted,
                )
            }
        }
    }
}

@Composable
fun RoomScreen(state: UiState, room: Room, onBack: () -> Unit, onInspect: (String) -> Unit, onOpenNfcSettings: () -> Unit) =
    Page(room.name) {
        val latest = state.history.latestByZone()
        NfcProblem(state, onOpenNfcSettings)
        room.zones.forEach { zone ->
            val last = latest[room.id to zone.id]
            Panel {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Dot(last)
                    Text(zone.name, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                    Muted("≈ ${zone.recommendedSeconds} s")
                }
                Muted(zone.tip)
                if (last != null) Muted(describe(last), color = Palette.text)
                MainButton(
                    if (last == null) "Inspecter" else "Inspecter à nouveau",
                    secondary = last != null, enabled = state.nfcEnabled,
                ) { onInspect(zone.id) }
            }
        }
        TextButton(onBack) { Text("Toutes les pièces") }
    }

@Composable
fun InspectionScreen(state: UiState, mode: Mode.Inspecting, onFinish: (Boolean) -> Unit, onCancel: () -> Unit) =
    Page(mode.zone.name) {
        Text(mode.zone.tip, style = MaterialTheme.typography.bodyLarge, color = Palette.muted)
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            Radar(state.mood(), Modifier.size(220.dp))
        }
        Status(state)
        ContactPanel(state)
        Panel {
            Text(
                if (state.sweepProgress >= 1f) "Durée conseillée atteinte" else "Balayage effectif",
                style = MaterialTheme.typography.titleMedium,
            )
            LinearProgressIndicator(
                progress = { state.sweepProgress }, modifier = Modifier.fillMaxWidth(),
                color = Palette.green, trackColor = Palette.line, drawStopIndicator = {},
            )
            Muted((if (state.facts.hasLinearAcceleration) "Seul le temps passé à bouger avec le NFC actif est compté." else "Le temps passé avec le NFC actif est compté.") + " À vous de couvrir toute la surface : l'application ne sait pas où vous êtes passé.")
        }
        if (state.cardDetected) MainButton("C'est ma carte") { onFinish(true) }
        MainButton("Rien trouvé ici", secondary = true) { onFinish(false) }
        TextButton(onCancel, Modifier.fillMaxWidth()) { Text("Annuler sans enregistrer") }
    }

@Composable
fun HistoryScreen(history: List<Inspection>, onClear: () -> Unit) = Page("Historique") {
    if (history.isEmpty()) {
        Text(
            "Aucune zone inspectée. Ouvrez une pièce et inspectez une première zone : elle apparaîtra ici.",
            style = MaterialTheme.typography.bodyLarge, color = Palette.muted,
        )
        return@Page
    }
    Panel {
        history.asReversed().forEachIndexed { i, item ->
            if (i > 0) HorizontalDivider(color = Palette.line)
            Row(
                Modifier.fillMaxWidth().padding(vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically,
            ) {
                Dot(item)
                Column {
                    Text(SearchPlan.zone(item.roomId, item.zoneId)?.name.orEmpty(), style = MaterialTheme.typography.titleMedium)
                    Muted("${SearchPlan.room(item.roomId)?.name} · ${describe(item)}")
                }
            }
        }
    }
    MainButton("Effacer l'historique", secondary = true, onClick = onClear)
    Muted("L'historique ne contient que les zones, les dates et les durées. Il reste sur ce téléphone.")
}

@Composable
private fun Dot(item: Inspection?) {
    val color = when {
        item == null -> Palette.line
        item.outcome == Outcome.FOUND || item.thorough -> Palette.green
        else -> Palette.amber
    }
    Box(Modifier.size(10.dp).background(color, CircleShape))
}

private fun describe(item: Inspection): String {
    val date = DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(Date(item.at))
    val result = when {
        item.outcome == Outcome.FOUND -> "carte trouvée"
        item.thorough -> "rien trouvé"
        else -> "rien trouvé, passage rapide (${item.effectiveSeconds} s)"
    }
    return "$date, $result"
}
