package fr.findmycard.core

import kotlin.math.abs
import kotlin.math.sqrt

enum class Motion { STILL, SWEEPING, TOO_FAST }

/**
 * Agitation du téléphone (accélération linéaire lissée). Un accéléromètre ne donne pas une
 * vitesse fiable : on ne s'en sert que pour savoir si l'on balaye, et si le geste est brusque.
 */
class MotionMeter {
    private var energy = 0f

    fun add(x: Float, y: Float, z: Float): Motion {
        energy += 0.06f * ((x * x + y * y + z * z) - energy)
        return current
    }

    val current: Motion
        get() = sqrt(energy).let {
            when {
                it < 0.12f -> Motion.STILL
                it < 2.5f -> Motion.SWEEPING
                else -> Motion.TOO_FAST
            }
        }
}

/**
 * EXPÉRIMENTAL. Variation du champ magnétique par rapport à une référence prise au départ.
 * Réagit aux aimants et au métal (fermoir, porte-cartes aimanté), pas à la carte elle-même.
 */
class MagneticAnomaly(private val calibrationSamples: Int = 60) {
    private var count = 0
    private var sum = 0.0

    val calibrated: Boolean get() = count >= calibrationSamples

    /** Écart absolu en µT, ou null pendant l'étalonnage. */
    fun add(x: Float, y: Float, z: Float): Float? {
        val magnitude = sqrt(x * x + y * y + z * z)
        if (!calibrated) {
            sum += magnitude
            count++
            return null
        }
        return abs(magnitude - (sum / count).toFloat())
    }
}
