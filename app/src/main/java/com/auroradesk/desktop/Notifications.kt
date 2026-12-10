package com.auroradesk.desktop

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build

object Notifications {
    const val CHANNEL_GENERAL = "auroradesk.general"
    const val CHANNEL_ALARMS = "auroradesk.alarms"
    private var nextId = 2000

    fun ensureChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val general = NotificationChannel(
            CHANNEL_GENERAL, "AuroraDesk alerts", NotificationManager.IMPORTANCE_DEFAULT
        ).apply { description = "Alerts from desktop apps" }
        val alarms = NotificationChannel(
            CHANNEL_ALARMS, "Alarms", NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Alarms set in the Clock app"
            enableVibration(true)
        }
        nm.createNotificationChannel(general)
        nm.createNotificationChannel(alarms)
    }

    fun granted(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < 33) return true
        return ctx.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
    }

    fun show(
        ctx: Context,
        title: String,
        body: String,
        channelId: String = CHANNEL_GENERAL,
        id: Int = nextId++
    ): Boolean {
        if (!granted(ctx)) return false
        ensureChannels(ctx)
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return false
        val open = PendingIntent.getActivity(
            ctx, 0, Intent(ctx, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val builder = if (Build.VERSION.SDK_INT >= 26)
            Notification.Builder(ctx, channelId) else @Suppress("DEPRECATION") Notification.Builder(ctx)
        val notification = builder
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(open)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .build()
        nm.notify(id, notification)
        return true
    }
}
