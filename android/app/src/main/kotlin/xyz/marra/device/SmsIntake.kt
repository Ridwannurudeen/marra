package xyz.marra.device

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import marra.obj

/** Registered only by the sideload/emulator manifest; no notification title fallback. */
class MarraSmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isEmpty()) return
        val origin = messages.first().originatingAddress
        if (messages.any { it.originatingAddress != origin }) return
        val text = messages.joinToString("") { it.messageBody.orEmpty() }
        val flags = try { classifyIntake(text) }
            catch (_: marra.EngineError) { return }
        (context.applicationContext as? DeviceHost)?.deviceIntake?.onAlert(DeviceAlert(
            text, context.packageName, obj("kind" to "sms", "originatingAddress" to origin, "originProof" to "receiver"),
            System.currentTimeMillis(), flags,
        ))
    }
}
