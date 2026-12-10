package com.auroradesk.desktop

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.OpenableColumns
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.SeekBar
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Music: a real local audio player using MediaPlayer and Storage Access Framework files. */
class MusicActivity : Activity() {

    private lateinit var p: UI.Palette
    private lateinit var listView: ListView
    private lateinit var adapter: TrackAdapter
    private lateinit var nowTitle: TextView
    private lateinit var nowArtist: TextView
    private lateinit var artwork: ImageView
    private lateinit var seek: SeekBar
    private lateinit var timeNow: TextView
    private lateinit var timeEnd: TextView
    private lateinit var playBtn: TextView
    private lateinit var volumeBar: SeekBar
    private lateinit var shuffleBtn: TextView
    private lateinit var repeatBtn: TextView
    private lateinit var addBtn: TextView

    private val tracks = mutableListOf<Track>()
    private var index = -1
    private var player: MediaPlayer? = null
    private var prepared = false
    private var playing = false
    private var shuffle = false
    private var repeatMode = 0 // 0 off, 1 all, 2 one
    private var focusRequest: AudioFocusRequest? = null
    private val handler = Handler(Looper.getMainLooper())
    private var seeking = false

    private data class Track(val uri: String, var title: String, var artist: String, var duration: Long)

    private val audio by lazy { getSystemService(AudioManager::class.java) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        p = UI.palette(this)
        UI.applyEdgeToEdge(this)
        build()
        loadTracks()
        autoplayLast()
    }

    private fun build() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(p.bg)
        }
        val top = UI.topBar(this, "Music", onBack = { finishWithFade() })
        addBtn = UI.iconButton(this, "+", "Add music") { pickAudio() }
        top.addView(addBtn, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 40f), UI.dp(this@MusicActivity, 40f)))
        UI.applyInsetTop(this, top)
        root.addView(top, LinearLayout.LayoutParams(-1, -2))

        val now = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(UI.dp(this@MusicActivity, 16f), UI.dp(this@MusicActivity, 10f), UI.dp(this@MusicActivity, 16f), UI.dp(this@MusicActivity, 8f))
            setBackgroundColor(p.panel)
        }
        artwork = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            setBackgroundColor(p.panel2)
            setImageDrawable(null)
            contentDescription = "Album artwork"
        }
        val artFrame = android.widget.FrameLayout(this).apply {
            background = UI.bg(p.panel2, 14f, this@MusicActivity)
            addView(artwork, android.widget.FrameLayout.LayoutParams(-1, -1))
        }
        now.addView(artFrame, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 150f), UI.dp(this@MusicActivity, 150f)))
        nowTitle = UI.text(this, "No song selected", 17f, p.text, true)
        nowTitle.gravity = Gravity.CENTER
        nowTitle.maxLines = 1
        nowArtist = UI.text(this, "Add audio files to start", 12f, p.subtext)
        nowArtist.gravity = Gravity.CENTER
        nowArtist.maxLines = 1
        now.addView(nowTitle, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UI.dp(this@MusicActivity, 8f) })
        now.addView(nowArtist, LinearLayout.LayoutParams(-1, -2))

        val times = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(UI.dp(this@MusicActivity, 20f), UI.dp(this@MusicActivity, 6f), UI.dp(this@MusicActivity, 20f), 0)
        }
        timeNow = UI.text(this, "0:00", 10f, p.subtext)
        timeEnd = UI.text(this, "0:00", 10f, p.subtext)
        times.addView(timeNow, LinearLayout.LayoutParams(0, -2, 1f))
        timeEnd.gravity = Gravity.END
        times.addView(timeEnd)
        now.addView(times, LinearLayout.LayoutParams(-1, -2))

        seek = SeekBar(this).apply {
            max = 1000
            progress = 0
            progressTintList = android.content.res.ColorStateList.valueOf(p.accent)
            thumbTintList = android.content.res.ColorStateList.valueOf(p.accent)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(bar: SeekBar?, progress: Int, fromUser: Boolean) {
                    if (fromUser && prepared) {
                        val duration = player?.duration ?: 0
                        timeNow.text = fmt((duration.toLong() * progress) / 1000)
                    }
                }
                override fun onStartTrackingTouch(bar: SeekBar?) { seeking = true }
                override fun onStopTrackingTouch(bar: SeekBar?) {
                    seeking = false
                    val duration = player?.duration ?: 0
                    if (prepared && duration > 0) player?.seekTo((duration.toLong() * (bar?.progress ?: 0) / 1000).toInt())
                }
            })
        }
        now.addView(seek, LinearLayout.LayoutParams(-1, -2).apply {
            marginStart = UI.dp(this@MusicActivity, 14f)
            marginEnd = UI.dp(this@MusicActivity, 14f)
        })

        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, UI.dp(this@MusicActivity, 2f), 0, UI.dp(this@MusicActivity, 4f))
        }
        shuffleBtn = UI.iconButton(this, "\u21C4", "Shuffle") { shuffle = !shuffle; paintToggles() }
        val prev = UI.iconButton(this, "\u23EE", "Previous") { prev() }
        playBtn = UI.text(this, "\u25B6", 22f, Color.WHITE, true).apply {
            gravity = Gravity.CENTER
            background = android.graphics.drawable.GradientDrawable().apply {
                shape = android.graphics.drawable.GradientDrawable.OVAL
                setColor(p.accent)
            }
            setOnClickListener { toggle() }
            contentDescription = "Play or pause"
        }
        val next = UI.iconButton(this, "\u23ED", "Next") { next() }
        repeatBtn = UI.iconButton(this, "\u21BB", "Repeat") {
            repeatMode = (repeatMode + 1) % 3
            paintToggles()
            UI.toast(this, listOf("Repeat off", "Repeat all", "Repeat one")[repeatMode])
        }
        val pad = UI.dp(this@MusicActivity, 5f)
        controls.addView(shuffleBtn, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 40f), UI.dp(this@MusicActivity, 40f)).apply { marginEnd = pad })
        controls.addView(prev, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 44f), UI.dp(this@MusicActivity, 44f)))
        controls.addView(playBtn, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 56f), UI.dp(this@MusicActivity, 56f)).apply {
            marginStart = UI.dp(this@MusicActivity, 4f); marginEnd = UI.dp(this@MusicActivity, 4f)
        })
        controls.addView(next, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 44f), UI.dp(this@MusicActivity, 44f)))
        controls.addView(repeatBtn, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 40f), UI.dp(this@MusicActivity, 40f)).apply { marginStart = pad })
        now.addView(controls, LinearLayout.LayoutParams(-1, -2))

        val vol = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(UI.dp(this@MusicActivity, 20f), 0, UI.dp(this@MusicActivity, 20f), UI.dp(this@MusicActivity, 6f))
        }
        vol.addView(UI.text(this, "\uD83D\uDD08", 12f, p.subtext))
        volumeBar = SeekBar(this).apply {
            max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            progress = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
            progressTintList = android.content.res.ColorStateList.valueOf(p.subtext)
            thumbTintList = android.content.res.ColorStateList.valueOf(p.subtext)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(bar: SeekBar?, value: Int, fromUser: Boolean) {
                    if (fromUser) {
                        audio.setStreamVolume(AudioManager.STREAM_MUSIC, value, 0)
                        Prefs.setMusicVolume(this@MusicActivity, value)
                    }
                }
                override fun onStartTrackingTouch(bar: SeekBar?) {}
                override fun onStopTrackingTouch(bar: SeekBar?) {}
            })
        }
        vol.addView(volumeBar, LinearLayout.LayoutParams(0, -2, 1f))
        now.addView(vol, LinearLayout.LayoutParams(-1, -2))
        root.addView(now, LinearLayout.LayoutParams(-1, -2))

        val listHead = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(UI.dp(this@MusicActivity, 16f), UI.dp(this@MusicActivity, 6f), UI.dp(this@MusicActivity, 16f), UI.dp(this@MusicActivity, 2f))
        }
        val label = UI.text(this, "Playlist", 12f, p.subtext, true)
        listHead.addView(label, LinearLayout.LayoutParams(0, -2, 1f))
        val note = UI.text(this, "Playback stops if Android closes the app", 9f, p.subtext)
        listHead.addView(note)
        root.addView(listHead, LinearLayout.LayoutParams(-1, -2))

        listView = ListView(this).apply {
            divider = null
            setBackgroundColor(p.bg)
            setPadding(UI.dp(this@MusicActivity, 8f), 0, UI.dp(this@MusicActivity, 8f), UI.dp(this@MusicActivity, 8f))
            clipToPadding = false
        }
        adapter = TrackAdapter()
        listView.adapter = adapter
        listView.setOnItemClickListener { _, _, position, _ -> playIndex(position) }
        listView.setOnItemLongClickListener { _, _, position, _ ->
            confirmRemove(position)
            true
        }
        root.addView(listView, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)
        paintToggles()
    }

    private fun paintToggles() {
        shuffleBtn.alpha = if (shuffle) 1f else 0.45f
        repeatBtn.alpha = if (repeatMode == 0) 0.45f else 1f
        repeatBtn.text = if (repeatMode == 2) "\u21BB1" else "\u21BB"
    }

    private fun finishWithFade() {
        stopPlayback()
        finish()
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out)
    }

    @Deprecated("Deprecated in Android")
    override fun onBackPressed() = finishWithFade()

    private fun pickAudio() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "audio/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        try {
            startActivityForResult(intent, REQ_AUDIO)
        } catch (e: Exception) {
            UI.toast(this, "No Android file picker is available.")
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_AUDIO || resultCode != RESULT_OK) return
        val uris = mutableListOf<Uri>()
        val clip = data?.clipData
        if (clip != null) for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri)
        data?.data?.let { uris.add(it) }
        if (uris.isEmpty()) return
        Thread {
            var added = 0
            uris.forEach { uri ->
                try {
                    contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                } catch (e: Exception) {
                    // Some providers grant access only for this session.
                }
                if (tracks.any { it.uri == uri.toString() }) return@forEach
                val name = displayName(uri)
                var title = name.substringBeforeLast('.')
                var artist = "Unknown artist"
                var duration = 0L
                val retriever = MediaMetadataRetriever()
                try {
                    retriever.setDataSource(this, uri)
                    title = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE) ?: title
                    artist = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST)
                        ?: retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUMARTIST)
                        ?: artist
                    duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
                } catch (e: Exception) {
                    // Keep the file name when metadata is missing.
                } finally {
                    try { retriever.release() } catch (e: Exception) {}
                }
                synchronized(tracks) { tracks.add(Track(uri.toString(), title, artist, duration)) }
                added++
            }
            runOnUiThread {
                saveTracks()
                adapter.notifyDataSetChanged()
                UI.toast(this, if (added > 0) "Added $added track${if (added == 1) "" else "s"}." else "No new tracks were added.")
                if (index < 0 && tracks.isNotEmpty()) {
                    index = 0
                    showTrack()
                }
            }
        }.start()
    }

    private fun displayName(uri: Uri): String {
        return try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else "Audio file"
            } ?: "Audio file"
        } catch (e: Exception) {
            "Audio file"
        }
    }

    private fun loadTracks() {
        val raw = Prefs.get(this).getString("music_tracks", null) ?: return
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                tracks.add(Track(o.getString("uri"), o.optString("title", "Audio"), o.optString("artist", "Unknown artist"), o.optLong("duration", 0)))
            }
            index = Prefs.get(this).getInt("music_index", -1)
            adapter.notifyDataSetChanged()
            if (index !in tracks.indices) index = if (tracks.isNotEmpty()) 0 else -1
            showTrack()
        } catch (e: Exception) {
            UI.toast(this, "The saved playlist could not be read.")
        }
    }

    private fun autoplayLast() {
        // Show the saved track without starting playback.
        showTrack()
    }

    private fun saveTracks() {
        try {
            val arr = JSONArray()
            synchronized(tracks) {
                tracks.forEach { t ->
                    arr.put(JSONObject().put("uri", t.uri).put("title", t.title).put("artist", t.artist).put("duration", t.duration))
                }
            }
            Prefs.get(this).edit().putString("music_tracks", arr.toString()).putInt("music_index", index).apply()
        } catch (e: Exception) {
            UI.toast(this, "The playlist could not be saved.")
        }
    }

    private fun showTrack() {
        val t = tracks.getOrNull(index)
        if (t == null) {
            nowTitle.text = "No song selected"
            nowArtist.text = if (tracks.isEmpty()) "Add audio files to start" else "Tap a track to play"
            timeNow.text = "0:00"; timeEnd.text = "0:00"
            artwork.setImageDrawable(null)
            artwork.setBackgroundColor(p.panel2)
            playBtn.text = "\u25B6"
            return
        }
        nowTitle.text = t.title
        nowArtist.text = t.artist
        timeEnd.text = fmt(t.duration)
        seek.progress = 0
        loadArtwork(Uri.parse(t.uri))
        adapter.notifyDataSetChanged()
    }

    private fun loadArtwork(uri: Uri) {
        artwork.setImageDrawable(null)
        artwork.setBackgroundColor(p.panel2)
        Thread {
            var bitmap: Bitmap? = null
            val retriever = MediaMetadataRetriever()
            try {
                retriever.setDataSource(this, uri)
                val bytes = retriever.embeddedPicture
                if (bytes != null) bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            } catch (e: Exception) {
                // Use the colour placeholder.
            } finally {
                try { retriever.release() } catch (e: Exception) {}
            }
            if (bitmap != null) runOnUiThread {
                if (tracks.getOrNull(index)?.uri == uri.toString()) artwork.setImageBitmap(bitmap)
            }
        }.start()
    }

    private fun playIndex(i: Int) {
        if (i !in tracks.indices) return
        index = i
        saveTracks()
        playCurrent()
    }

    private fun playCurrent() {
        val t = tracks.getOrNull(index)
        if (t == null) { UI.toast(this, "Add a track first."); return }
        stopPlayback()
        val uri = Uri.parse(t.uri)
        try {
            player = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .build()
                )
                setDataSource(this@MusicActivity, uri)
                setOnPreparedListener { mp ->
                    prepared = true
                    seek.progress = 0
                    timeEnd.text = fmt((mp.duration ?: 0).toLong())
                    mp.start()
                    playing = true
                    playBtn.text = "\u23F8"
                    requestFocus()
                    startProgress()
                }
                setOnCompletionListener {
                    when {
                        repeatMode == 2 -> { it.seekTo(0); it.start() }
                        shuffle && tracks.size > 1 -> playIndex(randomOther())
                        index < tracks.lastIndex -> playIndex(index + 1)
                        repeatMode == 1 && tracks.isNotEmpty() -> playIndex(0)
                        else -> { playing = false; playBtn.text = "\u25B6"; seek.progress = 0; stopProgress() }
                    }
                }
                setOnErrorListener { _, what, extra ->
                    UI.toast(this@MusicActivity, "This track cannot be played (${what}/${extra}).")
                    playing = false
                    playBtn.text = "\u25B6"
                    true
                }
                prepareAsync()
            }
            showTrack()
            nowTitle.text = t.title
        } catch (e: Exception) {
            UI.toast(this, "Cannot open this audio file: ${e.message}")
        }
    }

    private fun randomOther(): Int {
        if (tracks.size <= 1) return 0
        var next = index
        while (next == index) next = (Math.random() * tracks.size).toInt().coerceIn(0, tracks.size - 1)
        return next
    }

    private fun toggle() {
        if (tracks.isEmpty()) { pickAudio(); return }
        val mp = player
        if (mp == null) { playIndex(if (index in tracks.indices) index else 0); return }
        if (prepared) {
            if (mp.isPlaying) { mp.pause(); playing = false; playBtn.text = "\u25B6" }
            else { mp.start(); playing = true; playBtn.text = "\u23F8"; startProgress() }
        }
    }

    private fun next() {
        if (tracks.isEmpty()) return
        if (shuffle) playIndex(randomOther())
        else playIndex((index + 1) % tracks.size)
    }

    private fun prev() {
        if (tracks.isEmpty()) return
        val mp = player
        if (prepared && mp != null && mp.currentPosition > 4000) {
            mp.seekTo(0)
            return
        }
        playIndex(if (index - 1 < 0) tracks.lastIndex else index - 1)
    }

    private fun startProgress() {
        handler.removeCallbacksAndMessages(null)
        val tick = object : Runnable {
            override fun run() {
                val mp = player ?: return
                if (prepared) {
                    val dur = mp.duration.coerceAtLeast(1)
                    if (!seeking) {
                        seek.progress = ((mp.currentPosition.toLong() * 1000) / dur).toInt().coerceIn(0, 1000)
                        timeNow.text = fmt(mp.currentPosition.toLong())
                        timeEnd.text = fmt(dur.toLong())
                    }
                }
                handler.postDelayed(this, 400)
            }
        }
        handler.post(tick)
    }

    private fun stopProgress() {
        handler.removeCallbacksAndMessages(null)
    }

    private fun fmt(ms: Long): String {
        val total = ms / 1000
        return String.format(Locale.US, "%d:%02d", total / 60, total % 60)
    }

    private fun requestFocus() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build())
                    .setOnAudioFocusChangeListener { change ->
                        if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT && playing) { player?.pause() }
                    }
                    .build()
                focusRequest = request
                audio.requestAudioFocus(request)
            } else {
                @Suppress("DEPRECATION")
                audio.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
            }
        } catch (e: Exception) {
            // Playback still works without audio focus on some devices.
        }
    }

    private fun abandonFocus() {
        try {
            if (Build.VERSION.SDK_INT >= 26) focusRequest?.let { audio.abandonAudioFocusRequest(it) }
            else @Suppress("DEPRECATION") audio.abandonAudioFocus(null)
        } catch (e: Exception) {}
        focusRequest = null
    }

    private fun stopPlayback() {
        stopProgress()
        try {
            player?.stop()
        } catch (e: Exception) {
            // The player may already be released.
        }
        try {
            player?.release()
        } catch (e: Exception) {}
        player = null
        prepared = false
        playing = false
        abandonFocus()
        playBtn.text = "\u25B6"
    }

    private fun confirmRemove(position: Int) {
        val t = tracks.getOrNull(position) ?: return
        android.app.AlertDialog.Builder(this)
            .setTitle("Remove from playlist?")
            .setMessage(t.title + "\n\nThe audio file stays on this device.")
            .setPositiveButton("Remove") { _, _ ->
                tracks.removeAt(position)
                if (index == position) { stopPlayback(); index = if (tracks.isEmpty()) -1 else 0; showTrack() }
                else if (index > position) index--
                saveTracks()
                adapter.notifyDataSetChanged()
                UI.toast(this, "Removed from the playlist.")
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    override fun onPause() {
        super.onPause()
        saveTracks()
    }

    override fun onDestroy() {
        stopProgress()
        stopPlayback()
        saveTracks()
        super.onDestroy()
    }

    private inner class TrackAdapter : BaseAdapter() {
        override fun getCount() = tracks.size
        override fun getItem(position: Int) = tracks[position]
        override fun getItemId(position: Int) = position.toLong()

        override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
            val t = tracks[position]
            val row = LinearLayout(this@MusicActivity)
            row.orientation = LinearLayout.HORIZONTAL
            row.gravity = Gravity.CENTER_VERTICAL
            row.setPadding(UI.dp(this@MusicActivity, 10f), UI.dp(this@MusicActivity, 8f), UI.dp(this@MusicActivity, 10f), UI.dp(this@MusicActivity, 8f))
            row.minimumHeight = UI.dp(this@MusicActivity, 48f)
            if (position == index) row.setBackgroundColor(p.selected)
            val num = UI.text(this@MusicActivity, if (position == index) "\u25B6" else (position + 1).toString(), 12f, if (position == index) p.accent else p.subtext, true)
            num.gravity = Gravity.CENTER
            row.addView(num, LinearLayout.LayoutParams(UI.dp(this@MusicActivity, 26f), -2))
            val textWrap = LinearLayout(this@MusicActivity).apply { orientation = LinearLayout.VERTICAL }
            val title = UI.text(this@MusicActivity, t.title, 14f, p.text)
            title.maxLines = 1
            val sub = UI.text(this@MusicActivity, t.artist, 11f, p.subtext)
            sub.maxLines = 1
            textWrap.addView(title); textWrap.addView(sub)
            row.addView(textWrap, LinearLayout.LayoutParams(0, -2, 1f).apply { marginStart = UI.dp(this@MusicActivity, 8f) })
            val dur = UI.text(this@MusicActivity, fmt(t.duration), 11f, p.subtext)
            row.addView(dur)
            return row
        }
    }

    companion object {
        private const val REQ_AUDIO = 5001
    }
}
