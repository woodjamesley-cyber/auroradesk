package com.auroradesk.desktop

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra("id", 0)
        val label = intent.getStringExtra("label") ?: "Alarm"
        val hour = intent.getIntExtra("hour", 0)
        val minute = intent.getIntExtra("minute", 0)

        Notifications.ensureChannels(context)
        val nm = context.getSystemService(android.app.NotificationManager::class.java)
        val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        if (nm != null && Notifications.granted(context)) {
            val channel = android.app.NotificationChannel(
                Notifications.CHANNEL_ALARMS, "Alarms", android.app.NotificationManager.IMPORTANCE_HIGH
            ).apply {
                enableVibration(true)
                setSound(sound, android.media.AudioAttributes.Builder()
                    .setUsage(android.media.AudioAttributes.USAGE_ALARM)
                    .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build())
            }
            nm.createNotificationChannel(channel)
            val notification = android.app.Notification.Builder(context, Notifications.CHANNEL_ALARMS)
                .setSmallIcon(R.drawable.ic_launcher_foreground)
                .setContentTitle(label)
                .setContentText(String.format("%02d:%02d", hour, minute))
                .setAutoCancel(true)
                .setCategory(android.app.Notification.CATEGORY_ALARM)
                .build()
            nm.notify(7000 + id, notification)
        }
        // Alarms repeat every day until the user removes or disables them.
        AlarmScheduler.load(context).firstOrNull { it.id == id }?.let { AlarmScheduler.schedule(context, it) }
    }
}
