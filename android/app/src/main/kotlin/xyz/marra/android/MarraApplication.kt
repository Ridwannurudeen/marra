package xyz.marra.android

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import xyz.marra.device.DeviceHost
import xyz.marra.device.DeviceIntake

class MarraApplication : Application(), DeviceHost {
    lateinit var graph: AppGraph
        private set
    override val deviceIntake: DeviceIntake get() = graph

    override fun onCreate() {
        super.onCreate()
        graph = AppGraph(this)
        val unlock = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                if (intent.action == Intent.ACTION_USER_PRESENT) graph.onUnlock()
            }
        }
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(unlock, IntentFilter(Intent.ACTION_USER_PRESENT), Context.RECEIVER_NOT_EXPORTED)
        else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(unlock, IntentFilter(Intent.ACTION_USER_PRESENT))
        }
    }
}
