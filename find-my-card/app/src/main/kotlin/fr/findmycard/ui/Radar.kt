package fr.findmycard.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp

enum class RadarMood { OFF, SEARCHING, CARD, OTHER_TAG }

/**
 * Le faisceau tournant montre que le lecteur émet, rien de plus. Aucun point n'est placé dans le
 * disque : le NFC ne fournit ni direction ni distance. En cas de contact, le symbole apparaît au
 * centre, c'est-à-dire « sous l'antenne ».
 */
@Composable
fun Radar(mood: RadarMood, modifier: Modifier = Modifier) {
    val color by animateColorAsState(
        when (mood) {
            RadarMood.OFF -> Palette.muted
            RadarMood.OTHER_TAG -> Palette.amber
            else -> Palette.green
        },
        tween(350), label = "couleur",
    )
    if (mood == RadarMood.OFF) {
        Canvas(modifier.clearAndSetSemantics { }) {
            rings(color, 0.35f)
            card(color, 0.55f, 0.22f)
        }
        return
    }
    val transition = rememberInfiniteTransition(label = "radar")
    val angle by transition.animateFloat(
        0f, 360f, infiniteRepeatable(tween(2_600, easing = LinearEasing)), label = "faisceau",
    )
    val pulse by transition.animateFloat(
        0f, 1f, infiniteRepeatable(tween(1_100, easing = LinearEasing), RepeatMode.Restart), label = "onde",
    )
    Canvas(modifier.clearAndSetSemantics { }) {
        val radius = size.minDimension / 2
        if (mood == RadarMood.SEARCHING) {
            rings(color, 0.6f)
            rotate(angle) {
                drawCircle(
                    Brush.sweepGradient(
                        0f to Color.Transparent, 0.72f to Color.Transparent, 1f to color.copy(alpha = 0.42f),
                        center = center,
                    ),
                    radius,
                )
                drawLine(color, center, Offset(center.x + radius, center.y), 2.dp.toPx())
            }
            drawCircle(Palette.background, radius * 0.17f)
            drawCircle(color, radius * 0.045f)
        } else {
            drawCircle(Brush.radialGradient(listOf(color.copy(alpha = 0.34f), Color.Transparent), center, radius), radius)
            repeat(3) { i ->
                val p = (pulse + i / 3f) % 1f
                drawCircle(color.copy(alpha = (1 - p) * 0.8f), radius * (0.3f + 0.7f * p), style = Stroke(2.5.dp.toPx()))
            }
            card(color, 1f, 0.36f)
        }
    }
}

private fun DrawScope.rings(color: Color, strength: Float) {
    val radius = size.minDimension / 2
    listOf(1f to 0.35f, 0.74f to 0.5f, 0.48f to 0.7f).forEach { (r, a) ->
        drawCircle(color.copy(alpha = a * strength), radius * r - 1.dp.toPx(), style = Stroke(1.5.dp.toPx()))
    }
}

private fun DrawScope.card(color: Color, alpha: Float, scale: Float) {
    val w = size.minDimension * scale
    val h = w / 1.586f // proportions ISO/IEC 7810 ID-1
    val origin = Offset(center.x - w / 2, center.y - h / 2)
    drawRoundRect(color.copy(alpha = alpha), origin, Size(w, h), CornerRadius(w * 0.07f))
    drawRoundRect(
        Palette.background.copy(alpha = 0.75f),
        Offset(origin.x + w * 0.12f, origin.y + h * 0.34f), Size(w * 0.17f, h * 0.24f), CornerRadius(w * 0.02f),
    )
}
