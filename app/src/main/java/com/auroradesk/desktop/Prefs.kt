package com.auroradesk.desktop

import android.content.Context

/** Small shared-preferences store shared by the desktop and the native screens. */
object Prefs {
    private const val FILE = "auroradesk"

    fun get(ctx: Context) = ctx.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    fun theme(ctx: Context): String = get(ctx).getString("theme", "dark") ?: "dark"
    fun setTheme(ctx: Context, value: String) = get(ctx).edit().putString("theme", value).apply()

    fun accent(ctx: Context): String = get(ctx).getString("accent", "#2F7BFF") ?: "#2F7BFF"
    fun setAccent(ctx: Context, value: String) = get(ctx).edit().putString("accent", value).apply()

    fun finderTree(ctx: Context): String? = get(ctx).getString("finder_tree", null)
    fun setFinderTree(ctx: Context, value: String?) {
        get(ctx).edit().putString("finder_tree", value).apply()
    }

    fun finderSort(ctx: Context): String = get(ctx).getString("finder_sort", "name") ?: "name"
    fun setFinderSort(ctx: Context, value: String) = get(ctx).edit().putString("finder_sort", value).apply()

    fun finderView(ctx: Context): String = get(ctx).getString("finder_view", "list") ?: "list"
    fun setFinderView(ctx: Context, value: String) = get(ctx).edit().putString("finder_view", value).apply()

    fun browserHome(ctx: Context): String =
        get(ctx).getString("browser_home", "https://duckduckgo.com") ?: "https://duckduckgo.com"
    fun setBrowserHome(ctx: Context, value: String) = get(ctx).edit().putString("browser_home", value).apply()

    fun musicVolume(ctx: Context): Int = get(ctx).getInt("music_volume", 80)
    fun setMusicVolume(ctx: Context, value: Int) = get(ctx).edit().putInt("music_volume", value).apply()

    fun photosSort(ctx: Context): String = get(ctx).getString("photos_sort", "newest") ?: "newest"
    fun setPhotosSort(ctx: Context, value: String) = get(ctx).edit().putString("photos_sort", value).apply()

    fun wallpaper(ctx: Context): String? = get(ctx).getString("wallpaper", null)
    fun setWallpaper(ctx: Context, value: String?) = get(ctx).edit().putString("wallpaper", value).apply()
}
