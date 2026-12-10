package com.auroradesk.desktop

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

data class AuroraAlarm(
    val id: Int,
    val hour: Int,
    val minute: Int,
    val label: String,
    val enabled: Boolean
)

object AlarmScheduler {
    private const val KEY = "alarms_v1"

    fun load(ctx: Context): MutableList<AuroraAlarm> {
        val raw = Prefs.get(ctx).getString(KEY, null) ?: return mutableListOf()
        return try {
            val arr = JSONArray(raw)
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                AuroraAlarm(
                    o.getInt("id"), o.getInt("hour"), o.getInt("minute"),
                    o.optString("label", "Alarm"), o.optBoolean("enabled", true)
                )
            }
        } catch (e: Exception) {
            mutableListOf()
        }
    }

    fun save(ctx: Context, list: List<AuroraAlarm>) {
        val arr = JSONArray()
        list.forEach { a ->
            arr.put(JSONObject().put("id", a.id).put("hour", a.hour)
                .put("minute", a.minute).put("label", a.label).put("enabled", a.enabled))
        }
        Prefs.get(ctx).edit().putString(KEY, arr.toString()).apply()
    }

    fun add(ctx: Context, hour: Int, minute: Int, label: String): AuroraAlarm {
        val list = load(ctx)
        val id = (list.maxOfOrNull { it.id } ?: 0) + 1
        val alarm = AuroraAlarm(id, hour.coerceIn(0, 23), minute.coerceIn(0, 59), label.ifBlank { "Alarm" }, true)
        list.add(alarm)
        save(ctx, list)
        return alarm
    }

    fun remove(ctx: Context, id: Int) {
        cancel(ctx, id)
        save(ctx, load(ctx).filter { it.id != id })
    }

    fun nextTrigger(a: AuroraAlarm): Long {
        val now = Calendar.getInstance()
        val next = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, a.hour)
            set(Calendar.MINUTE, a.minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        if (next.timeInMillis <= now.timeInMillis) next.add(Calendar.DAY_OF_YEAR, 1)
        return next.timeInMillis
    }

    fun canScheduleExact(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < 31) return true
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return false
        return am.canScheduleExactAlarms()
    }

    private fun pending(ctx: Context, a: AuroraAlarm): PendingIntent {
        val intent = Intent(ctx, AlarmReceiver::class.java).apply {
            putExtra("id", a.id)
            putExtra("label", a.label)
            putExtra("hour", a.hour)
            putExtra("minute", a.minute)
        }
        return PendingIntent.getBroadcast(
            ctx, 3000 + a.id, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    @Suppress("MissingPermission")
    fun schedule(ctx: Context, a: AuroraAlarm): Boolean {
        if (!a.enabled) return false
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return false
        val pi = pending(ctx, a)
        val at = nextTrigger(a)
        return try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            }
            true
        } catch (e: SecurityException) {
            false
        }
    }

    fun cancel(ctx: Context, id: Int) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val list = load(ctx)
        val a = list.firstOrNull { it.id == id } ?: return
        am.cancel(pending(ctx, a))
    }

    fun repairAfterUpdate(ctx: Context) {
        load(ctx).filter { it.enabled }.forEach { schedule(ctx, it) }
    }

    fun rescheduleAll(ctx: Context) {
        load(ctx).filter { it.enabled }.forEach { schedule(ctx, it) }
    }
}
