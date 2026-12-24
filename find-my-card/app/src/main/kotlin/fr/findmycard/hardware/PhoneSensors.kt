package fr.findmycard.hardware

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager

/** Écoute d'un capteur du téléphone sur trois axes. Rappels sur le thread principal. */
class AxisSensor(
    context: Context,
    type: Int,
    private val onSample: (Float, Float, Float) -> Unit,
) : SensorEventListener {
    private val manager = context.getSystemService(SensorManager::class.java)
    private val sensor: Sensor? = manager?.getDefaultSensor(type)

    val available: Boolean get() = sensor != null

    fun start() {
        sensor?.let { manager?.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) }
    }

    fun stop() {
        manager?.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent) = onSample(event.values[0], event.values[1], event.values[2])
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
