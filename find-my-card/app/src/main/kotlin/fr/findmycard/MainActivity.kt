package fr.findmycard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.nfc.NfcAdapter
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import fr.findmycard.ui.App
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val vm: SearchViewModel by viewModels()

    private val nfcState = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = vm.refreshDevice()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bars = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(bars, bars)
        setContent { App(vm) }

        // Le champ NFC n'est émis que pendant une recherche ET avec l'application au premier plan.
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.RESUMED) {
                vm.refreshDevice()
                vm.state.map { it.nfcEnabled to it.mode }.distinctUntilChanged().collectLatest { (enabled, mode) ->
                    if (!enabled || mode == Mode.Idle) return@collectLatest
                    // Écran éteint = NFC coupé par Android : on le garde allumé pendant la recherche.
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    try {
                        vm.turnFieldOn(this@MainActivity)
                        awaitCancellation()
                    } finally {
                        vm.turnFieldOff(this@MainActivity)
                        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    }
                }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        registerReceiver(nfcState, IntentFilter(NfcAdapter.ACTION_ADAPTER_STATE_CHANGED))
    }

    override fun onStop() {
        unregisterReceiver(nfcState)
        vm.stopMagnet()
        super.onStop()
    }
}
