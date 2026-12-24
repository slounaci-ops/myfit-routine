package fr.findmycard.ui

import android.content.Intent
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.DrawableRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import fr.findmycard.Mode
import fr.findmycard.R
import fr.findmycard.SearchViewModel
import fr.findmycard.core.SearchPlan
import fr.findmycard.hardware.ExternalDetectorClient

enum class Tab(val label: String, @param:DrawableRes val icon: Int) {
    RADAR("Radar", R.drawable.ic_tab_radar),
    ROOMS("Pièces", R.drawable.ic_tab_rooms),
    HISTORY("Historique", R.drawable.ic_tab_history),
    DEVICE("Appareil", R.drawable.ic_tab_device),
}

@Composable
fun App(vm: SearchViewModel) = FindMyCardTheme {
    val state by vm.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable { mutableStateOf(Tab.RADAR) }
    var roomId by rememberSaveable { mutableStateOf<String?>(null) }
    val context = LocalContext.current
    val openNfc: () -> Unit = {
        runCatching { context.startActivity(Intent(Settings.ACTION_NFC_SETTINGS)) }
            .onFailure { context.startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS)) }
    }
    val askBluetooth = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        vm.connectExternal()
    }
    val actions = remember(vm) {
        object : DeviceActions {
            override fun startCardTest() = vm.startCardTest()
            override fun startRangeTest(thicknessMm: Int) = vm.startRangeTest(thicknessMm)
            override fun stop() = vm.stop()
            override fun testAlert() = vm.testAlert()
            override fun setSound(on: Boolean) = vm.setSound(on)
            override fun setConfirmPayment(on: Boolean) = vm.setConfirmPayment(on)
            override fun startMagnet() = vm.startMagnet()
            override fun stopMagnet() = vm.stopMagnet()
            override fun disconnectExternal() = vm.disconnectExternal()
            override fun connectExternal() {
                if (ExternalDetectorClient.hasPermissions(context)) vm.connectExternal()
                else askBluetooth.launch(ExternalDetectorClient.permissions)
            }
        }
    }
    val inspecting = state.mode as? Mode.Inspecting
    val room = roomId?.let(SearchPlan::room)

    BackHandler(enabled = state.scanning || (tab == Tab.ROOMS && room != null) || tab != Tab.RADAR) {
        when {
            state.scanning -> vm.stop()
            tab == Tab.ROOMS && room != null -> roomId = null
            else -> tab = Tab.RADAR
        }
    }

    Scaffold(
        containerColor = Palette.background,
        bottomBar = {
            if (inspecting == null) {
                NavigationBar(containerColor = Palette.surface) {
                    Tab.entries.forEach { item ->
                        NavigationBarItem(
                            selected = tab == item,
                            onClick = {
                                if (tab == item) {
                                    if (item == Tab.ROOMS) roomId = null
                                } else {
                                    // Une recherche ne continue jamais hors de l'écran qui l'affiche.
                                    if (state.scanning) vm.stop()
                                    if (state.magnetRunning) vm.stopMagnet()
                                    tab = item
                                }
                            },
                            icon = { Icon(painterResource(item.icon), contentDescription = null) },
                            label = { Text(item.label) },
                        )
                    }
                }
            }
        },
    ) { insets ->
        Box(Modifier.fillMaxSize().padding(insets)) {
            when {
                inspecting != null -> InspectionScreen(state, inspecting, vm::finishInspection, vm::stop)
                tab == Tab.RADAR -> RadarScreen(state, vm::startFreeSearch, vm::stop, openNfc)
                tab == Tab.ROOMS && room != null ->
                    RoomScreen(state, room, { roomId = null }, { vm.startInspection(room.id, it) }, openNfc)
                tab == Tab.ROOMS -> RoomsScreen(state.history) { roomId = it.id }
                tab == Tab.HISTORY -> HistoryScreen(state.history, vm::clearHistory)
                else -> DeviceScreen(state, actions, openNfc)
            }
        }
    }
}
