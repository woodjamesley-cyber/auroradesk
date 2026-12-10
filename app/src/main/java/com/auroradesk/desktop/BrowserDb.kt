package com.auroradesk.desktop

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/** Persistent bookmarks and history for the Safari screen. */
class BrowserDb(context: Context) : SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE bookmarks (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, url TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(url))")
        db.execSQL("CREATE TABLE history (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, url TEXT NOT NULL, visited INTEGER NOT NULL)")
        db.execSQL("CREATE INDEX idx_history_visited ON history(visited DESC)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Version 1 is the first schema. Future migrations go here.
    }

    data class Bookmark(val id: Long, val title: String, val url: String)
    data class HistoryEntry(val id: Long, val title: String, val url: String, val visited: Long)

    fun addBookmark(title: String, url: String) {
        val values = ContentValues().apply {
            put("title", title.ifBlank { url })
            put("url", url)
            put("created", System.currentTimeMillis())
        }
        try {
            writableDatabase.insertWithOnConflict("bookmarks", null, values, SQLiteDatabase.CONFLICT_REPLACE)
        } catch (e: Exception) {
            // A failed bookmark is reported to the caller through isBookmarked().
        }
    }

    fun removeBookmark(url: String) {
        writableDatabase.delete("bookmarks", "url = ?", arrayOf(url))
    }

    fun isBookmarked(url: String): Boolean {
        readableDatabase.query("bookmarks", arrayOf("id"), "url = ?", arrayOf(url), null, null, null).use {
            return it.moveToFirst()
        }
    }

    fun bookmarks(): List<Bookmark> {
        val out = mutableListOf<Bookmark>()
        readableDatabase.query("bookmarks", null, null, null, null, null, "created DESC").use { c ->
            while (c.moveToNext()) {
                out.add(Bookmark(c.getLong(c.getColumnIndexOrThrow("id")),
                    c.getString(c.getColumnIndexOrThrow("title")),
                    c.getString(c.getColumnIndexOrThrow("url"))))
            }
        }
        return out
    }

    fun addHistory(title: String, url: String) {
        if (url.startsWith("about:") || url.isBlank()) return
        val values = ContentValues().apply {
            put("title", title.ifBlank { url })
            put("url", url)
            put("visited", System.currentTimeMillis())
        }
        try {
            writableDatabase.insert("history", null, values)
            // keep the table small
            writableDatabase.execSQL("DELETE FROM history WHERE id NOT IN (SELECT id FROM history ORDER BY visited DESC LIMIT 500)")
        } catch (e: Exception) {
            // History is best effort; browsing must not fail when the disk is full.
        }
    }

    fun history(): List<HistoryEntry> {
        val out = mutableListOf<HistoryEntry>()
        readableDatabase.query("history", null, null, null, null, null, "visited DESC", "200").use { c ->
            while (c.moveToNext()) {
                out.add(HistoryEntry(c.getLong(c.getColumnIndexOrThrow("id")),
                    c.getString(c.getColumnIndexOrThrow("title")),
                    c.getString(c.getColumnIndexOrThrow("url")),
                    c.getLong(c.getColumnIndexOrThrow("visited"))))
            }
        }
        return out
    }

    fun clearHistory() {
        writableDatabase.delete("history", null, null)
    }

    companion object {
        private const val DB_NAME = "auroradesk_browser.db"
        private const val DB_VERSION = 1
    }
}
