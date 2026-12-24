package fr.findmycard.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import fr.findmycard.hardware.AntennaSpot

@Composable
fun Page(title: String, content: @Composable ColumnScope.() -> Unit) = Column(
    Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
) {
    Text(title, style = MaterialTheme.typography.headlineLarge, modifier = Modifier.semantics { heading() })
    content()
}

@Composable
fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) = Column(
    modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Palette.surface).padding(18.dp),
    verticalArrangement = Arrangement.spacedBy(10.dp),
    content = content,
)

@Composable
fun SectionTitle(text: String) = Text(
    text,
    style = MaterialTheme.typography.headlineSmall,
    modifier = Modifier.padding(top = 10.dp).semantics { heading() },
)

@Composable
fun Muted(text: String, modifier: Modifier = Modifier, color: Color = Palette.muted) =
    Text(text, modifier, style = MaterialTheme.typography.bodyMedium, color = color)

@Composable
fun MainButton(text: String, modifier: Modifier = Modifier, secondary: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) =
    Button(
        onClick,
        modifier.fillMaxWidth().heightIn(min = 54.dp),
        enabled = enabled,
        shape = RoundedCornerShape(16.dp),
        colors = if (secondary) {
            ButtonDefaults.buttonColors(containerColor = Palette.raised, contentColor = Palette.text)
        } else {
            ButtonDefaults.buttonColors()
        },
    ) { Text(text, style = MaterialTheme.typography.labelLarge) }

@Composable
fun Toggle(title: String, detail: String, checked: Boolean, onChange: (Boolean) -> Unit) = Row(
    Modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.spacedBy(14.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    Column(Modifier.weight(1f)) {
        Text(title, style = MaterialTheme.typography.titleMedium)
        Muted(detail)
    }
    Switch(checked, onChange, Modifier.semantics { contentDescription = title })
}

/** Dos du téléphone : l'axe X est inversé par rapport à la face avant fournie par Android. */
@Composable
fun AntennaDiagram(spots: List<AntennaSpot>, modifier: Modifier = Modifier) = Canvas(
    modifier.size(74.dp, 148.dp).semantics { contentDescription = "Position de l'antenne NFC, téléphone vu de dos" },
) {
    drawRoundRect(Palette.raised, cornerRadius = CornerRadius(12.dp.toPx()))
    drawRoundRect(Palette.muted, cornerRadius = CornerRadius(12.dp.toPx()), style = Stroke(1.5.dp.toPx()))
    spots.forEach {
        val at = Offset((1 - it.x) * size.width, it.y * size.height)
        drawCircle(Palette.green.copy(alpha = 0.25f), 17.dp.toPx(), at)
        drawCircle(Palette.green, 5.dp.toPx(), at)
    }
}

fun antennaAdvice(spots: List<AntennaSpot>): String {
    val y = spots.firstOrNull()?.y
        ?: return "Position inconnue sur ce téléphone. Elle se trouve souvent au dos, dans la moitié haute."
    return when {
        y < 0.34f -> "Au dos, dans le tiers supérieur. C'est cette partie qu'il faut passer sur les objets."
        y < 0.67f -> "Au dos, vers le milieu. C'est cette partie qu'il faut passer sur les objets."
        else -> "Au dos, dans le tiers inférieur. C'est cette partie qu'il faut passer sur les objets."
    }
}
