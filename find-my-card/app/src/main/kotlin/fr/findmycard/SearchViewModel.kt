package fr.findmycard

import android.app.Activity
import android.app.Application
import android.content.Context
import android.hardware.Sensor
import android.os.SystemClock
import androidx.core.content.edit
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import fr.findmycard.core.ContactLevel
import fr.findmycard.core.ContactTracker
import fr.findmycard.core.DetectorFrame
import fr.findmycard.core.DeviceFacts
import fr.findmycard.core.HistoryCodec
import fr.findmycard.core.Inspection
import fr.findmycard.core.MagneticAnomaly
import fr.findmycard.core.Motion
import fr.findmycard.core.MotionMeter
import fr.findmycard.core.Outcome
import fr.findmycard.core.SearchPlan
import fr.findmycard.core.SweepTimer
import fr.findmycard.core.TagKind
import fr.findmycard.core.Zone
import fr.findmycard.hardware.Alerts
import fr.findmycard.hardware.AntennaSpot
import fr.findmycard.hardware.AxisSensor
import fr.findmycard.hardware.ExternalDetectorClient
import fr.findmycard.hardware.LinkState
import fr.findmycard.hardware.NfcScanner
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Ce que l'utilisateur est en train de faire avec le lecteur NFC. */
sealed interface Mode {
    data object Idle : Mode
    data object FreeSearch : Mode
    data class Inspecting(val roomId: String, val zone: Zone) : Mode
    data object CardTest : Mode
    data class RangeTest(val thicknessMm: Int) : Mode
}

data class RangeResult(val thicknessMm: Int, val detected: Boolean)

data class UiState(
    val hasNfc: Boolean = false,
    val nfcEnabled: Boolean = false,
    val mode: Mode = Mode.Idle,
    /** Le mode lecteur est réellement actif (application au premier plan, NFC allumé). */
    val fieldOn: Boolean = false,
    val level: ContactLevel = ContactLevel.NONE,
    val inContact: Boolean = false,
    val stability: Float? = null,
    val kind: TagKind? = null,
    val payment: Boolean? = null,
    val contactAtStart: Boolean = false,
    /** null si le téléphone n'a pas d'accéléromètre : on n'affirme alors rien sur le geste. */
    val motion: Motion? = null,
    val sweepProgress: Float = 0f,
    val history: List<Inspection> = emptyList(),
    val antennas: List<AntennaSpot> = emptyList(),
    val facts: DeviceFacts = DeviceFacts(false, false, false, false, false, false, false),
    val sound: Boolean = true,
    val muted: Boolean = false,
    val confirmPayment: Boolean = false,
    /** Plus grande épaisseur réussie lors d'un test réel sur ce téléphone. */
    val measuredRangeMm: Int? = null,
    val lastRange: RangeResult? = null,
    val magnetRunning: Boolean = false,
    /** null pendant l'étalonnage. */
    val magnetDelta: Float? = null,
    val link: LinkState = LinkState.IDLE,
    val frame: DetectorFrame? = null,
) {
    val scanning: Boolean get() = mode != Mode.Idle
    val cardDetected: Boolean get() = level != ContactLevel.NONE && kind == TagKind.SMARTCARD
}

class SearchViewModel(app: Application) : AndroidViewModel(app), NfcScanner.Listener {
    private val prefs = app.getSharedPreferences("findmycard", Context.MODE_PRIVATE)
    private val _state = MutableStateFlow(UiState())
    val state: StateFlow<UiState> = _state.asStateFlow()

    private val scanner = NfcScanner(app, this)
    private val alerts = Alerts(app)
    private val tracker = ContactTracker()
    private var motionMeter = MotionMeter()
    private var sweep = SweepTimer()
    private var magnetic = MagneticAnomaly()
    private var ticker: Job? = null
    private var fieldOnAt = 0L
    private var lastAlertAt = 0L

    private val motionSensor = AxisSensor(app, Sensor.TYPE_LINEAR_ACCELERATION) { x, y, z -> motionMeter.add(x, y, z) }
    private val magnetSensor = AxisSensor(app, Sensor.TYPE_MAGNETIC_FIELD) { x, y, z ->
        val delta = magnetic.add(x, y, z)
        _state.update { if (it.magnetRunning) it.copy(magnetDelta = delta) else it }
    }
    private val external = ExternalDetectorClient(
        app,
        onState = { link -> _state.update { it.copy(link = link, frame = if (link == LinkState.CONNECTED) it.frame else null) } },
        onFrame = ::onExternalFrame,
    )

    init {
        val confirm = prefs.getBoolean(KEY_CONFIRM, false)
        scanner.confirmPayment = confirm
        _state.update {
            it.copy(
                history = HistoryCodec.decode(prefs.getString(KEY_HISTORY, "").orEmpty()),
                sound = prefs.getBoolean(KEY_SOUND, true),
                confirmPayment = confirm,
                measuredRangeMm = prefs.getInt(KEY_RANGE, -1).takeIf { mm -> mm >= 0 },
                antennas = scanner.antennaSpots(),
            )
        }
        refreshDevice()
    }

    fun refreshDevice() = _state.update {
        val antennas = it.antennas.ifEmpty { scanner.antennaSpots() }
        it.copy(
            hasNfc = scanner.hasNfc,
            nfcEnabled = scanner.isEnabled,
            muted = alerts.isMuted,
            antennas = antennas,
            facts = DeviceFacts(
                hasNfc = scanner.hasNfc,
                nfcEnabled = scanner.isEnabled,
                cardSeen = prefs.getBoolean(KEY_CARD_SEEN, false),
                antennaKnown = antennas.isNotEmpty(),
                hasVibrator = alerts.hasVibrator,
                hasLinearAcceleration = motionSensor.available,
                hasMagnetometer = magnetSensor.available,
            ),
        )
    }

    // --- Recherche ---------------------------------------------------------------------------

    fun startFreeSearch() = begin(Mode.FreeSearch)
    fun startCardTest() = begin(Mode.CardTest)
    fun startRangeTest(thicknessMm: Int) = begin(Mode.RangeTest(thicknessMm))
    fun startInspection(roomId: String, zoneId: String) {
        val zone = SearchPlan.zone(roomId, zoneId) ?: return
        begin(Mode.Inspecting(roomId, zone))
    }

    private fun begin(mode: Mode) {
        refreshDevice()
        if (!state.value.nfcEnabled) return
        clearContact()
        motionMeter = MotionMeter()
        sweep = SweepTimer()
        _state.update { it.copy(mode = mode, sweepProgress = 0f, lastRange = null) }
    }

    fun stop() {
        _state.update { it.copy(mode = Mode.Idle) }
        clearContact()
    }

    /** Clôt l'inspection en cours. [found] est toujours une déclaration de l'utilisateur. */
    fun finishInspection(found: Boolean) {
        val mode = state.value.mode as? Mode.Inspecting ?: return
        val item = Inspection(
            mode.roomId, mode.zone.id, System.currentTimeMillis(),
            if (found) Outcome.FOUND else Outcome.NOTHING,
            (sweep.effectiveMs / 1000).toInt(),
        )
        saveHistory((state.value.history + item).takeLast(500))
        stop()
    }

    fun clearHistory() = saveHistory(emptyList())

    private fun saveHistory(items: List<Inspection>) {
        prefs.edit { putString(KEY_HISTORY, HistoryCodec.encode(items)) }
        _state.update { it.copy(history = items) }
    }

    /** Appelé par l'activité, au premier plan uniquement. */
    fun turnFieldOn(activity: Activity) {
        clearContact()
        if (!scanner.start(activity)) {
            stop()
            return
        }
        fieldOnAt = SystemClock.elapsedRealtime()
        motionSensor.start()
        _state.update { it.copy(fieldOn = true) }
        ticker = viewModelScope.launch {
            var last = fieldOnAt
            while (true) {
                delay(TICK_MS)
                val now = SystemClock.elapsedRealtime()
                tick(now, now - last)
                last = now
            }
        }
    }

    fun turnFieldOff(activity: Activity) {
        ticker?.cancel()
        scanner.stop(activity)
        motionSensor.stop()
        clearContact()
        _state.update { it.copy(fieldOn = false) }
    }

    private fun tick(now: Long, dt: Long) {
        // Sans accéléromètre (null), on ne peut pas contrôler le geste : on compte tout le temps actif.
        val motion = if (motionSensor.available) motionMeter.current else null
        sweep.tick(dt, scanning = true, moving = motion != Motion.STILL)
        refreshContact(now)
        _state.update {
            it.copy(
                motion = motion,
                sweepProgress = (it.mode as? Mode.Inspecting)?.let { m -> sweep.progress(m.zone) } ?: 0f,
            )
        }
        val range = state.value.mode as? Mode.RangeTest
        if (range != null && now - fieldOnAt >= RANGE_TEST_MS) endRangeTest(range.thicknessMm, detected = false)
    }

    private fun refreshContact(now: Long) = _state.update {
        val level = tracker.level(now)
        it.copy(
            level = level,
            inContact = tracker.inContact,
            stability = tracker.stability(now),
            kind = if (level == ContactLevel.NONE) null else it.kind,
            payment = if (level == ContactLevel.NONE) null else it.payment,
        )
    }

    private fun clearContact() {
        tracker.reset()
        _state.update {
            it.copy(
                level = ContactLevel.NONE, inContact = false, stability = null,
                kind = null, payment = null, contactAtStart = false,
            )
        }
    }

    private fun endRangeTest(thicknessMm: Int, detected: Boolean) {
        if (detected && thicknessMm > (state.value.measuredRangeMm ?: -1)) {
            prefs.edit { putInt(KEY_RANGE, thicknessMm) }
            _state.update { it.copy(measuredRangeMm = thicknessMm) }
        }
        stop()
        _state.update { it.copy(lastRange = RangeResult(thicknessMm, detected)) }
    }

    // Rappels NFC (thread de fond) -------------------------------------------------------------

    override fun onContact(kind: TagKind, payment: Boolean?) {
        viewModelScope.launch(Dispatchers.Main.immediate) {
            if (!state.value.fieldOn) return@launch
            val now = SystemClock.elapsedRealtime()
            tracker.onContact(now)
            _state.update {
                it.copy(
                    kind = kind,
                    payment = payment ?: it.payment.takeIf { _ -> kind == it.kind },
                    contactAtStart = it.contactAtStart || now - fieldOnAt < AT_START_MS,
                )
            }
            refreshContact(now)
            if (now - lastAlertAt > ALERT_GAP_MS) {
                lastAlertAt = now
                if (kind == TagKind.SMARTCARD) alerts.cardFound(state.value.sound) else alerts.otherTag(state.value.sound)
            }
            if (kind == TagKind.SMARTCARD) {
                if (!state.value.facts.cardSeen) {
                    prefs.edit { putBoolean(KEY_CARD_SEEN, true) }
                    refreshDevice()
                }
                (state.value.mode as? Mode.RangeTest)?.let { endRangeTest(it.thicknessMm, detected = true) }
            }
        }
    }

    override fun onLost() {
        viewModelScope.launch(Dispatchers.Main.immediate) {
            if (state.value.fieldOn && tracker.inContact) tracker.onLost(SystemClock.elapsedRealtime())
        }
    }

    // --- Réglages et laboratoire ---------------------------------------------------------------

    fun testAlert() {
        refreshDevice()
        alerts.cardFound(state.value.sound)
    }

    fun setSound(on: Boolean) {
        prefs.edit { putBoolean(KEY_SOUND, on) }
        _state.update { it.copy(sound = on) }
    }

    fun setConfirmPayment(on: Boolean) {
        prefs.edit { putBoolean(KEY_CONFIRM, on) }
        scanner.confirmPayment = on
        _state.update { it.copy(confirmPayment = on) }
    }

    fun startMagnet() {
        magnetic = MagneticAnomaly()
        _state.update { it.copy(magnetRunning = true, magnetDelta = null) }
        magnetSensor.stop()
        magnetSensor.start()
    }

    fun stopMagnet() {
        magnetSensor.stop()
        _state.update { it.copy(magnetRunning = false, magnetDelta = null) }
    }

    fun connectExternal() = external.connect()
    fun disconnectExternal() = external.close()

    private var externalAnswered = false
    private fun onExternalFrame(frame: DetectorFrame) {
        if (frame.cardAnswered && !externalAnswered) alerts.cardFound(state.value.sound)
        externalAnswered = frame.cardAnswered
        _state.update { it.copy(frame = frame) }
    }

    override fun onCleared() {
        scanner.release()
        motionSensor.stop()
        magnetSensor.stop()
        external.close()
        alerts.release()
    }

    private companion object {
        const val KEY_HISTORY = "history"
        const val KEY_SOUND = "sound"
        const val KEY_CONFIRM = "confirmPayment"
        const val KEY_RANGE = "rangeMm"
        const val KEY_CARD_SEEN = "cardSeen"
        const val TICK_MS = 100L
        const val RANGE_TEST_MS = 5_000L
        const val AT_START_MS = 700L
        const val ALERT_GAP_MS = 1_500L
    }
}
