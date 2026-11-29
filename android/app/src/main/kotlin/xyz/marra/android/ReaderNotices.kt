package xyz.marra.android

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import xyz.marra.device.ReaderResult
import xyz.marra.device.lockSlip
import xyz.marra.android.ui.displayMoney

class ReaderNotices(private val context: Context) {
    fun show(result: ReaderResult, showWhileLocked: Boolean = true, language: String = "en") {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        if (result.status == "duplicate") return
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("reader", "Read money alerts", NotificationManager.IMPORTANCE_HIGH))
        val slip = lockSlip(result)
        val title = if (result.status == "secret") "Secret code. Tell no one." else slip.sender ?: "Marra"
        val body = when {
            result.status == "secret" -> "A private code arrived."
            result.warnings.isNotEmpty() -> "Check this alert. ${result.warnings.joinToString(" ") { warning ->
                when (warning) {
                    "balance-mismatch" -> "The balance does not follow."
                    "unknown-sender" -> "Sender not checked."
                    "overlapping-frames" -> "More than one reading fits. Ask a helper."
                    "sender-conflict" -> "Readings disagree for this sender. Ask a helper."
                    else -> "This alert could not be read."
                }
            }}"
            slip.amount != null && slip.currency != null -> displayMoney(slip.amount, slip.currency, language)
            else -> "A private message arrived."
        }
        val content = PendingIntent.getActivity(context, 1, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val replay = PendingIntent.getBroadcast(context, 2, Intent(context, ReplayReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val notification = Notification.Builder(context, "reader")
            .setSmallIcon(R.drawable.ic_marra).setContentTitle(title).setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body)).setContentIntent(content)
            .setVisibility(if (showWhileLocked) Notification.VISIBILITY_PUBLIC else Notification.VISIBILITY_SECRET)
            .setOnlyAlertOnce(true).setAutoCancel(true)
            .addAction(Notification.Action.Builder(null, "Hear it again", replay).build()).build()
        manager.notify(1, notification)
    }

    fun clear() { context.getSystemService(NotificationManager::class.java).cancel(1) }
}

class ReplayReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        (context.applicationContext as MarraApplication).graph.replay()
    }
}
