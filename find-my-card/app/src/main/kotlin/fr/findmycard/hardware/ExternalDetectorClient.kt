package fr.findmycard.hardware

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import fr.findmycard.core.DetectorFrame
import java.util.UUID

enum class LinkState { IDLE, UNSUPPORTED, BLUETOOTH_OFF, SCANNING, NOT_FOUND, CONNECTING, CONNECTED, LOST }

/** EXPÉRIMENTAL. Client BLE du détecteur ESP32. Les rappels arrivent sur le thread principal. */
@SuppressLint("MissingPermission") // contrôlée par hasPermissions() au début de connect()
class ExternalDetectorClient(
    context: Context,
    private val onState: (LinkState) -> Unit,
    private val onFrame: (DetectorFrame) -> Unit,
) {
    private val appContext = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private val adapter get() = appContext.getSystemService(BluetoothManager::class.java)?.adapter
    private var gatt: BluetoothGatt? = null
    private var scanning = false

    private val timeout = Runnable {
        stopScan()
        onState(LinkState.NOT_FOUND)
    }

    private val scanCallback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            main.post { if (scanning) open(result.device) }
        }

        override fun onScanFailed(errorCode: Int) {
            main.post {
                stopScan()
                onState(LinkState.NOT_FOUND)
            }
        }
    }

    fun connect() {
        close()
        when {
            Build.VERSION.SDK_INT < Build.VERSION_CODES.S || adapter == null || !hasPermissions(appContext) ->
                onState(LinkState.UNSUPPORTED)
            adapter?.isEnabled != true || adapter?.bluetoothLeScanner == null -> onState(LinkState.BLUETOOTH_OFF)
            else -> {
                val filter = ScanFilter.Builder()
                    .setServiceUuid(ParcelUuid.fromString(DetectorFrame.SERVICE_UUID)).build()
                val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
                scanning = true
                adapter?.bluetoothLeScanner?.startScan(listOf(filter), settings, scanCallback)
                main.postDelayed(timeout, 12_000)
                onState(LinkState.SCANNING)
            }
        }
    }

    fun close() {
        stopScan()
        gatt?.let {
            it.disconnect()
            it.close()
        }
        gatt = null
        onState(LinkState.IDLE)
    }

    private fun stopScan() {
        main.removeCallbacks(timeout)
        if (scanning) runCatching { adapter?.bluetoothLeScanner?.stopScan(scanCallback) }
        scanning = false
    }

    private fun open(device: BluetoothDevice) {
        stopScan()
        onState(LinkState.CONNECTING)
        gatt = device.connectGatt(appContext, false, gattCallback, BluetoothDevice.TRANSPORT_LE)
    }

    private val gattCallback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
            if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                g.discoverServices()
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                fail(g)
            }
        }

        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
            val characteristic = g.getService(UUID.fromString(DetectorFrame.SERVICE_UUID))
                ?.getCharacteristic(UUID.fromString(DetectorFrame.NOTIFY_UUID))
            val descriptor = characteristic?.getDescriptor(UUID.fromString(CCCD))
            if (characteristic == null || descriptor == null || !g.setCharacteristicNotification(characteristic, true)) {
                fail(g)
                return
            }
            @Suppress("DEPRECATION")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                g.writeDescriptor(descriptor, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)
            } else {
                descriptor.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                g.writeDescriptor(descriptor)
            }
        }

        override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, status: Int) {
            if (status == BluetoothGatt.GATT_SUCCESS) {
                main.post { if (g === gatt) onState(LinkState.CONNECTED) }
            } else {
                fail(g)
            }
        }

        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray) =
            deliver(g, value)

        @Deprecated("Android 12 et antérieurs")
        @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) deliver(g, c.value ?: return)
        }
    }

    private fun deliver(g: BluetoothGatt, value: ByteArray) {
        val frame = DetectorFrame.parse(value) ?: return
        main.post { if (g === gatt) onFrame(frame) }
    }

    private fun fail(g: BluetoothGatt) {
        main.post {
            g.close()
            if (g === gatt) {
                gatt = null
                onState(LinkState.LOST)
            }
        }
    }

    companion object {
        private const val CCCD = "00002902-0000-1000-8000-00805f9b34fb"

        val permissions: Array<String>
            get() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                arrayOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT)
            } else {
                emptyArray()
            }

        fun hasPermissions(context: Context) =
            permissions.all { context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
    }
}
