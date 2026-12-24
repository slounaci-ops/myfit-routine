package fr.findmycard.hardware

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/** Signaux sonores synthétisés (aucun fichier audio) et vibrations. */
class Alerts(context: Context) {
    private val audio = context.getSystemService(AudioManager::class.java)
    private val vibrator: Vibrator? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            context.getSystemService(VibratorManager::class.java)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }

    private val foundTone by lazy { track(880.0, 1174.7, 1568.0) }
    private val softTone by lazy { track(440.0) }

    val hasVibrator: Boolean get() = vibrator?.hasVibrator() == true
    val isMuted: Boolean get() = audio?.getStreamVolume(AudioManager.STREAM_MUSIC) == 0

    fun cardFound(sound: Boolean) {
        if (sound) play(foundTone)
        vibrate(longArrayOf(0, 90, 60, 90, 60, 260))
    }

    fun otherTag(sound: Boolean) {
        if (sound) play(softTone)
        vibrate(longArrayOf(0, 40))
    }

    fun release() {
        runCatching { foundTone?.release() }
        runCatching { softTone?.release() }
    }

    private fun vibrate(pattern: LongArray) {
        if (hasVibrator) vibrator?.vibrate(VibrationEffect.createWaveform(pattern, -1))
    }

    private fun play(track: AudioTrack?) {
        runCatching {
            track?.stop()
            track?.reloadStaticData()
            track?.play()
        }
    }

    private fun track(vararg notes: Double): AudioTrack? = runCatching {
        val perNote = RATE * 14 / 100
        val pcm = ShortArray(perNote * notes.size) { i ->
            val t = (i % perNote).toDouble() / RATE
            val envelope = minOf(1.0, t * 250) * exp(-t * 16)
            (sin(2 * PI * notes[i / perNote] * t) * envelope * 0.8 * Short.MAX_VALUE).toInt().toShort()
        }
        AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build(),
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setSampleRate(RATE)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build(),
            )
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(pcm.size * 2)
            .build()
            .also { it.write(pcm, 0, pcm.size) }
    }.getOrNull()

    private companion object { const val RATE = 44_100 }
}
