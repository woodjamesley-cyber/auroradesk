package com.auroradesk.desktop

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.provider.CalendarContract
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Locale

/**
 * Native capabilities for the web desktop. Every method either performs a real action or
 * reports an explicit error to the caller. Nothing is simulated.
 */
class DesktopBridge(private val activity: MainActivity, private val webView: android.webkit.WebView) {

    private val audio: AudioManager get() = activity.getSystemService(Context.AUDIO_SERVICE) as AudioManager

    private fun ok(extra: JSONObject = JSONObject()): String =
        JSONObject().put("ok", true).apply { extra.keys().forEach { put(it, extra.get(it)) } }.toString()

    private fun error(message: String): String =
        JSONObject().put("ok", false).put("error", message).toString()

    @JavascriptInterface
    fun info(): String {
        val bm = activity.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val battery = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY).coerceIn(0, 100)
        val sticky = activity.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val charging = sticky?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) == BatteryManager.BATTERY_STATUS_CHARGING ||
            sticky?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) == BatteryManager.BATTERY_STATUS_FULL
        val cm = activity.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val caps = cm.activeNetwork?.let { cm.getNetworkCapabilities(it) }
        val networkType = when {
            caps == null -> "offline"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "ethernet"
            else -> "other"
        }
        val metrics = activity.resources.displayMetrics
        val json = JSONObject()
            .put("ok", true)
            .put("native", true)
            .put("device", "${Build.MANUFACTURER} ${Build.MODEL}")
            .put("android", Build.VERSION.RELEASE)
            .put("sdk", Build.VERSION.SDK_INT)
            .put("battery", battery)
            .put("charging", charging)
            .put("network", networkType)
            .put("volume", audio.getStreamVolume(AudioManager.STREAM_MUSIC))
            .put("maxVolume", audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC))
            .put("theme", Prefs.theme(activity))
            .put("accent", Prefs.accent(activity))
            .put("version", BuildConfig.VERSION_NAME)
            .put("build", BuildConfig.VERSION_CODE)
            .put("screenW", metrics.widthPixels)
            .put("screenH", metrics.heightPixels)
            .put("density", metrics.density)
            .put("notifications", Notifications.granted(activity))
            .put("exactAlarms", AlarmScheduler.canScheduleExact(activity))
            .put("appStorage", dirSize(activity.filesDir))
        return json.toString()
    }

    private fun dirSize(dir: File): Long {
        var total = 0L
        dir.listFiles()?.forEach { f -> total += if (f.isDirectory) dirSize(f) else f.length() }
        return total
    }

    @JavascriptInterface
    fun setVolume(percent: Int): String {
        return try {
            val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            val value = (percent.coerceIn(0, 100) / 100.0 * max).toInt()
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, value, 0)
            ok(JSONObject().put("volume", value).put("maxVolume", max))
        } catch (e: Exception) {
            error("Android did not allow the volume change: ${e.message}")
        }
    }

    @JavascriptInterface
    fun getVolume(): String {
        return try {
            ok(JSONObject()
                .put("volume", audio.getStreamVolume(AudioManager.STREAM_MUSIC))
                .put("maxVolume", audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)))
        } catch (e: Exception) {
            error("Volume is not available: ${e.message}")
        }
    }

    /** Changes only the AuroraDesk window brightness. This is a real visible change. */
    @JavascriptInterface
    fun setBrightness(value: Double): String {
        return try {
            activity.runOnUiThread {
                val lp = activity.window.attributes
                lp.screenBrightness = value.coerceIn(0.05, 1.0).toFloat()
                activity.window.attributes = lp
            }
            ok(JSONObject().put("brightness", value.coerceIn(0.05, 1.0)))
        } catch (e: Exception) {
            error("Brightness change failed: ${e.message}")
        }
    }

    @JavascriptInterface
    fun openApp(id: String): String {
        val target: Class<out Activity>? = when (id) {
            "finder" -> FinderActivity::class.java
            "safari" -> BrowserActivity::class.java
            "music" -> MusicActivity::class.java
            "photos" -> PhotosActivity::class.java
            else -> null
        }
        if (target == null) return error("$id is a desktop app, open it in a window.")
        return try {
            activity.startActivity(Intent(activity, target))
            activity.overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out)
            ok()
        } catch (e: Exception) {
            error("Could not open $id: ${e.message}")
        }
    }

    @JavascriptInterface
    fun toast(message: String): String {
        activity.runOnUiThread { Toast.makeText(activity, message, Toast.LENGTH_SHORT).show() }
        return ok()
    }

    @JavascriptInterface
    fun notify(title: String, body: String): String {
        return try {
            val shown = Notifications.show(activity, title, body, Notifications.CHANNEL_GENERAL)
            if (shown) ok() else error("Notifications are blocked. Enable them in Android settings.")
        } catch (e: Exception) {
            error("Notification failed: ${e.message}")
        }
    }

    @JavascriptInterface
    fun requestNotifications(): String {
        if (Notifications.granted(activity)) return ok(JSONObject().put("granted", true))
        if (Build.VERSION.SDK_INT >= 33) {
            activity.requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 4100)
        }
        return ok(JSONObject().put("granted", false).put("requested", true))
    }

    @JavascriptInterface
    fun vibrate(ms: Int): String {
        return try {
            val v = activity.getSystemService(Context.VIBRATOR_SERVICE) as android.os.Vibrator
            v.vibrate(ms.toLong().coerceIn(10, 2000))
            ok()
        } catch (e: Exception) {
            error("Vibration is not available: ${e.message}")
        }
    }

    @JavascriptInterface
    fun setTheme(theme: String): String {
        if (theme != "light" && theme != "dark") return error("Unknown theme: $theme")
        Prefs.setTheme(activity, theme)
        activity.runOnUiThread {
            if (Build.VERSION.SDK_INT >= 30) {
                activity.window.insetsController?.setSystemBarsAppearance(
                    if (theme == "light") android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS else 0,
                    android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                )
            }
        }
        return ok()
    }

    @JavascriptInterface
    fun setAccent(color: String): String {
        return try {
            android.graphics.Color.parseColor(color)
            Prefs.setAccent(activity, color)
            ok()
        } catch (e: Exception) {
            error("Invalid color: $color")
        }
    }

    @JavascriptInterface
    fun shareText(text: String): String {
        return try {
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, text)
            }
            activity.startActivity(Intent.createChooser(send, "Share"))
            ok()
        } catch (e: Exception) {
            error("Share failed: ${e.message}")
        }
    }

    @JavascriptInterface
    fun openUrl(url: String): String {
        return try {
            activity.startActivity(
                Intent(activity, BrowserActivity::class.java).putExtra("url", url)
            )
            ok()
        } catch (e: Exception) {
            error("Could not open the browser: ${e.message}")
        }
    }

    @JavascriptInterface
    fun openSystemSettings(section: String): String {
        val action = when (section) {
            "wifi" -> Settings.ACTION_WIFI_SETTINGS
            "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
            "notifications" -> "android.settings.APP_NOTIFICATION_SETTINGS"
            "display" -> Settings.ACTION_DISPLAY_SETTINGS
            "sound" -> Settings.ACTION_SOUND_SETTINGS
            "storage" -> Settings.ACTION_INTERNAL_STORAGE_SETTINGS
            "apps" -> Settings.ACTION_APPLICATION_DETAILS_SETTINGS
            "accessibility" -> Settings.ACTION_ACCESSIBILITY_SETTINGS
            "keyboard" -> Settings.ACTION_INPUT_METHOD_SETTINGS
            "exact_alarm" -> "android.settings.REQUEST_SCHEDULE_EXACT_ALARM"
            "battery" -> "android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS"
            else -> Settings.ACTION_SETTINGS
        }
        return try {
            val intent = Intent(action)
            if (action == Settings.ACTION_APPLICATION_DETAILS_SETTINGS ||
                action == "android.settings.APP_NOTIFICATION_SETTINGS" ||
                action == "android.settings.REQUEST_SCHEDULE_EXACT_ALARM"
            ) {
                intent.data = Uri.parse("package:${activity.packageName}")
            }
            if (action == "android.settings.APP_NOTIFICATION_SETTINGS") {
                intent.putExtra("android.provider.extra.APP_PACKAGE", activity.packageName)
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(intent)
            ok()
        } catch (e: Exception) {
            error("Android settings screen is not available: ${e.message}")
        }
    }

    @JavascriptInterface
    fun addCalendarEvent(title: String, startMs: Long, endMs: Long, notes: String): String {
        return try {
            val intent = Intent(Intent.ACTION_INSERT).apply {
                data = CalendarContract.Events.CONTENT_URI
                putExtra(CalendarContract.Events.TITLE, title)
                putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, startMs)
                putExtra(CalendarContract.EXTRA_EVENT_END_TIME, endMs)
                putExtra(CalendarContract.Events.DESCRIPTION, notes)
                putExtra(CalendarContract.Events.EVENT_TIMEZONE, java.util.TimeZone.getDefault().id)
            }
            activity.startActivity(intent)
            ok(JSONObject().put("message", "Android calendar opened. Confirm the event there."))
        } catch (e: Exception) {
            error("No Android calendar app can accept the event: ${e.message}")
        }
    }

    @JavascriptInterface
    fun setAlarm(hour: Int, minute: Int, label: String): String {
        return try {
            val alarm = AlarmScheduler.add(activity, hour, minute, label)
            if (AlarmScheduler.schedule(activity, alarm)) {
                ok(JSONObject().put("id", alarm.id).put("next", AlarmScheduler.nextTrigger(alarm)))
            } else {
                error("Android blocked the alarm. Allow exact alarms in Settings.")
            }
        } catch (e: Exception) {
            error("Alarm failed: ${e.message}")
        }
    }

    @JavascriptInterface
    fun listAlarms(): String {
        val arr = JSONArray()
        AlarmScheduler.load(activity).forEach { a ->
            arr.put(JSONObject()
                .put("id", a.id)
                .put("hour", a.hour)
                .put("minute", a.minute)
                .put("label", a.label)
                .put("enabled", a.enabled)
                .put("next", AlarmScheduler.nextTrigger(a)))
        }
        return JSONObject().put("ok", true).put("alarms", arr).toString()
    }

    @JavascriptInterface
    fun cancelAlarm(id: Int): String {
        AlarmScheduler.remove(activity, id)
        return ok()
    }

    @JavascriptInterface
    fun storageInfo(): String {
        return try {
            val data = Environment.getDataDirectory()
            val fs = StatFs(data.path)
            val free = fs.availableBytes
            val total = fs.totalBytes
            ok(JSONObject()
                .put("free", free)
                .put("total", total)
                .put("appUsed", dirSize(activity.filesDir)))
        } catch (e: Exception) {
            error("Storage information is not available: ${e.message}")
        }
    }

    @JavascriptInterface
    fun locale(): String = Locale.getDefault().toString()

    @JavascriptInterface
    fun closeDesktop() {
        activity.runOnUiThread { activity.finish() }
    }
}
