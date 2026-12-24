package fr.findmycard.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import fr.findmycard.Mode
import fr.findmycard.UiState
import fr.findmycard.core.Check
import fr.findmycard.core.Compatibility
import fr.findmycard.hardware.LinkState
import kotlin.math.roundToInt

interface DeviceActions {
    fun startCardTest()
    fun startRangeTest(thicknessMm: Int)
    fun stop()
    fun testAlert()
    fun setSound(on: Boolean)
    fun setConfirmPayment(on: Boolean)
    fun startMagnet()
    fun stopMagnet()
    fun connectExternal()
    fun disconnectExternal()
}

@Composable
fun DeviceScreen(state: UiState, actions: DeviceActions, onOpenNfcSettings: () -> Unit) = Page("Appareil") {
    SectionTitle("Compatibilité")
    Panel {
        Compatibility.evaluate(state.facts).forEach { line ->
            val (color, word) = when (line.status) {
                Check.OK -> Palette.green to "Validé"
                Check.WARNING -> Palette.amber to "À noter"
                Check.FAILED -> Palette.red to "Échec"
                Check.UNKNOWN -> Palette.muted to "Non testé"
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.padding(top = 7.dp).size(10.dp).background(color, CircleShape))
                Column {
                    Text(line.title, style = MaterialTheme.typography.titleMedium)
                    Muted("$word. ${line.detail}")
                }
            }
        }
    }
    NfcProblem(state, onOpenNfcSettings)

    SectionTitle("Test avec une carte")
    Panel {
        if (state.mode == Mode.CardTest) {
            Text(
                if (state.cardDetected) "Carte détectée : ce téléphone convient." else "Posez une autre carte sans contact au dos du téléphone.",
                style = MaterialTheme.typography.titleMedium,
                color = if (state.cardDetected) Palette.green else Palette.text,
            )
            Muted("Faites-la glisser pour repérer l'endroit où elle répond le mieux.")
            MainButton("Terminer le test", secondary = true, onClick = actions::stop)
        } else {
            Muted("Vérifie la lecture réelle d'une puce du même type que votre carte perdue.")
            MainButton("Tester la lecture", enabled = state.nfcEnabled, onClick = actions::startCardTest)
        }
        MainButton("Tester le son et la vibration", secondary = true, onClick = actions::testAlert)
    }

    SectionTitle("Mesurer votre portée")
    RangePanel(state, actions)

    SectionTitle("Réglages")
    Panel {
        Toggle("Alerte sonore", "La vibration reste active.", state.sound, actions::setSound)
        Toggle(
            "Reconnaître les cartes de paiement",
            "Demande à la puce si elle propose un service de paiement, sans lire ni numéro, ni nom, ni date. Aucune transaction. Désactivé : aucune commande n'est envoyée à la carte.",
            state.confirmPayment, actions::setConfirmPayment,
        )
    }

    SectionTitle("Laboratoire")
    MagnetPanel(state, actions)
    ExternalPanel(state, actions)
    Muted("L'application n'a pas accès à Internet et ne lit pas l'identifiant des puces.")
}

@Composable
private fun RangePanel(state: UiState, actions: DeviceActions) = Panel {
    var thickness by rememberSaveable { mutableIntStateOf(10) }
    val running = state.mode is Mode.RangeTest
    Muted("Posez une carte sur une table, un livre ou un coussin d'épaisseur connue par-dessus, puis le téléphone à plat. Augmentez l'épaisseur jusqu'à l'échec.")
    Text("Épaisseur interposée : $thickness mm", style = MaterialTheme.typography.titleMedium)
    Slider(
        value = thickness.toFloat(),
        onValueChange = { thickness = (it / 5).roundToInt() * 5 },
        valueRange = 0f..80f, steps = 15, enabled = !running,
        modifier = Modifier.semantics { contentDescription = "Épaisseur en millimètres" },
    )
    if (running) {
        Text("Test en cours pendant 5 secondes. Bougez légèrement le téléphone.", style = MaterialTheme.typography.bodyLarge)
        MainButton("Annuler", secondary = true, onClick = actions::stop)
    } else {
        MainButton("Tester à $thickness mm", enabled = state.nfcEnabled) { actions.startRangeTest(thickness) }
    }
    state.lastRange?.let {
        Text(
            if (it.detected) "Détectée à travers ${it.thicknessMm} mm." else "Pas de détection à ${it.thicknessMm} mm.",
            color = if (it.detected) Palette.green else Palette.amber, style = MaterialTheme.typography.titleMedium,
        )
    }
    state.measuredRangeMm?.let { Muted("Meilleur résultat sur ce téléphone : $it mm.") }
}

@Composable
private fun ExperimentalLabel() = Text(
    "Expérimental",
    Modifier.background(Palette.amber.copy(alpha = 0.16f), RoundedCornerShape(8.dp)).padding(horizontal = 9.dp, vertical = 4.dp),
    style = MaterialTheme.typography.labelMedium, color = Palette.amber,
)

@Composable
private fun MagnetPanel(state: UiState, actions: DeviceActions) = Panel {
    ExperimentalLabel()
    Text("Détecteur de fermoir aimanté", style = MaterialTheme.typography.titleMedium)
    Muted("Utile si la carte est dans un étui à aimant. Il ne détecte pas la carte elle-même et réagit à tout objet métallique, ainsi qu'aux rotations du téléphone.")
    if (!state.facts.hasMagnetometer) {
        Muted("Ce téléphone n'a pas de magnétomètre.", color = Palette.amber)
    } else if (state.magnetRunning) {
        Text(
            state.magnetDelta?.let { "Variation : ${it.roundToInt()} µT" } ?: "Étalonnage, ne bougez pas",
            style = MaterialTheme.typography.headlineSmall,
        )
        MainButton("Arrêter", secondary = true, onClick = actions::stopMagnet)
    } else {
        MainButton("Démarrer", secondary = true, onClick = actions::startMagnet)
    }
}

@Composable
private fun ExternalPanel(state: UiState, actions: DeviceActions) = Panel {
    ExperimentalLabel()
    Text("Détecteur externe Bluetooth", style = MaterialTheme.typography.titleMedium)
    Muted("Boîtier ESP32 à fabriquer soi-même, avec une antenne plus grande que celle du téléphone. Nécessite Android 12.")
    val message = when (state.link) {
        LinkState.IDLE -> null
        LinkState.UNSUPPORTED -> "Impossible : Android 12, le Bluetooth et l'autorisation « Appareils à proximité » sont nécessaires."
        LinkState.BLUETOOTH_OFF -> "Activez le Bluetooth puis réessayez."
        LinkState.SCANNING -> "Recherche du détecteur…"
        LinkState.NOT_FOUND -> "Aucun détecteur trouvé. Vérifiez qu'il est allumé et proche."
        LinkState.CONNECTING -> "Connexion…"
        LinkState.CONNECTED -> "Détecteur connecté"
        LinkState.LOST -> "Connexion perdue."
    }
    message?.let { Text(it, style = MaterialTheme.typography.bodyLarge) }
    state.frame?.let { f ->
        Text(
            when {
                f.fault -> "Le module radio ne répond pas"
                f.cardAnswered -> "Une puce répond"
                f.calibrating -> "Étalonnage de l'antenne"
                else -> "Aucune puce ne répond"
            },
            style = MaterialTheme.typography.headlineSmall,
            color = if (f.cardAnswered) Palette.green else Palette.text,
        )
        f.loadShift?.let { Muted("Variation de charge de l'antenne : $it (mesure brute sans unité, le métal la modifie aussi).") }
    }
    if (state.link in setOf(LinkState.SCANNING, LinkState.CONNECTING, LinkState.CONNECTED)) {
        MainButton("Déconnecter", secondary = true, onClick = actions::disconnectExternal)
    } else {
        MainButton("Connecter", secondary = true, onClick = actions::connectExternal)
    }
}
