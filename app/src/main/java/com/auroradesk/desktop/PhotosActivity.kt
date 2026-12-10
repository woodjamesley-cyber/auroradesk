package com.auroradesk.desktop

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.util.LruCache
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.FrameLayout
import android.widget.GridView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.VideoView
import org.json.JSONArray
import org.json.JSONObject

/** Photos: a real gallery of media files chosen by the user through the Android picker. */
class PhotosActivity : Activity() {

    private lateinit var p: UI.Palette
    private lateinit var grid: GridView
    private lateinit var adapter: PhotoAdapter
    private lateinit var empty: LinearLayout
    private lateinit var countLabel: TextView
    private val items = mutableListOf<Photo>()
    private val thumbs = LruCache<String, Bitmap>(80)
    private var sort = "newest"
    private var viewer: View? = null

    private data class Photo(val uri: String, val name: String, val mime: String, val added: Long, val size: Long)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        p = UI.palette(this)
        UI.applyEdgeToEdge(this)
        sort = Prefs.photosSort(this)
        build()
        load()
    }

    private fun build() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(p.bg)
        }
        val top = UI.topBar(this, "Photos", onBack = { finishWithFade() })
        val add = UI.iconButton(this, "+", "Add photos or videos") { pickMedia() }
        val sortBtn = UI.iconButton(this, "\u21C5", "Sort") { showSort() }
        top.addView(add, LinearLayout.LayoutParams(UI.dp(this@PhotosActivity, 40f), UI.dp(this@PhotosActivity, 40f)).apply { marginEnd = UI.dp(this@PhotosActivity, 8f) })
        top.addView(sortBtn, LinearLayout.LayoutParams(UI.dp(this@PhotosActivity, 40f), UI.dp(this@PhotosActivity, 40f)))
        UI.applyInsetTop(this, top)
        root.addView(top, LinearLayout.LayoutParams(-1, -2))

        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(UI.dp(this@PhotosActivity, 14f), UI.dp(this@PhotosActivity, 5f), UI.dp(this@PhotosActivity, 14f), UI.dp(this@PhotosActivity, 5f))
            setBackgroundColor(p.panel)
        }
        countLabel = UI.text(this, "", 11f, p.subtext)
        bar.addView(countLabel, LinearLayout.LayoutParams(0, -2, 1f))
        bar.addView(UI.text(this, "Files you select stay on this device", 10f, p.subtext))
        root.addView(bar, LinearLayout.LayoutParams(-1, -2))

        val content = FrameLayout(this)
        grid = GridView(this).apply {
            numColumns = 3
            horizontalSpacing = UI.dp(this@PhotosActivity, 4f)
            verticalSpacing = UI.dp(this@PhotosActivity, 4f)
            setPadding(UI.dp(this@PhotosActivity, 6f), UI.dp(this@PhotosActivity, 6f), UI.dp(this@PhotosActivity, 6f), UI.dp(this@PhotosActivity, 12f))
            clipToPadding = false
            setBackgroundColor(p.bg)
        }
        adapter = PhotoAdapter()
        grid.adapter = adapter
        grid.setOnItemClickListener { _, _, position, _ -> openViewer(position) }
        grid.setOnItemLongClickListener { _, _, position, _ ->
            photoMenu(items[position], position)
            true
        }
        content.addView(grid, FrameLayout.LayoutParams(-1, -1))
        empty = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(p.bg)
            visibility = View.GONE
        }
        content.addView(empty, FrameLayout.LayoutParams(-1, -1))
        root.addView(content, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)
    }

    private fun finishWithFade() {
        finish()
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out)
    }

    @Deprecated("Deprecated in Android")
    override fun onBackPressed() {
        if (viewer != null) { closeViewer(); return }
        finishWithFade()
    }

    private fun pickMedia() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "video/*"))
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        try {
            startActivityForResult(intent, REQ_MEDIA)
        } catch (e: Exception) {
            UI.toast(this, "The Android file picker is not available.")
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_MEDIA || resultCode != RESULT_OK) return
        val uris = mutableListOf<Uri>()
        val clip = data?.clipData
        if (clip != null) for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri)
        data?.data?.let { uris.add(it) }
        var added = 0
        uris.forEach { uri ->
            try {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            } catch (e: Exception) {
                // Read access may still work for this session.
            }
            if (items.any { it.uri == uri.toString() }) return@forEach
            val mime = contentResolver.getType(uri) ?: "image/*"
            if (!mime.startsWith("image/") && !mime.startsWith("video/")) return@forEach
            var name = "Media"
            var size = 0L
            try {
                contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
                    if (c.moveToFirst()) {
                        name = c.getString(0) ?: name
                        size = if (c.isNull(1)) 0 else c.getLong(1)
                    }
                }
            } catch (e: Exception) {}
            items.add(Photo(uri.toString(), name, mime, System.currentTimeMillis(), size))
            added++
        }
        if (added > 0) {
            save()
            render()
            UI.toast(this, "Added $added item${if (added == 1) "" else "s"}.")
        }
    }

    private fun load() {
        val raw = Prefs.get(this).getString("photos_items", null) ?: return
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                items.add(Photo(o.getString("uri"), o.optString("name", "Media"), o.optString("mime", "image/*"), o.optLong("added", 0), o.optLong("size", 0)))
            }
            render()
        } catch (e: Exception) {
            UI.toast(this, "The saved photo list could not be read.")
        }
    }

    private fun save() {
        try {
            val arr = JSONArray()
            items.forEach {
                arr.put(JSONObject().put("uri", it.uri).put("name", it.name).put("mime", it.mime).put("added", it.added).put("size", it.size))
            }
            Prefs.get(this).edit().putString("photos_items", arr.toString()).apply()
        } catch (e: Exception) {
            UI.toast(this, "The photo list could not be saved.")
        }
    }

    private fun render() {
        when (sort) {
            "name" -> items.sortBy { it.name.lowercase() }
            "oldest" -> items.sortBy { it.added }
            else -> items.sortByDescending { it.added }
        }
        adapter.notifyDataSetChanged()
        countLabel.text = items.size.toString() + " item" + (if (items.size == 1) "" else "s")
        grid.visibility = if (items.isEmpty()) View.GONE else View.VISIBLE
        empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
        if (items.isEmpty()) {
            empty.removeAllViews()
            val icon = UI.text(this, "\u25A3", 54f, p.accent)
            icon.gravity = Gravity.CENTER
            empty.addView(icon)
            val title = UI.text(this, "No photos yet", 20f, p.text, true)
            title.gravity = Gravity.CENTER
            title.setPadding(0, UI.dp(this@PhotosActivity, 10f), 0, UI.dp(this@PhotosActivity, 4f))
            empty.addView(title)
            val message = UI.text(this, "Add photos and videos from this device.\nAndroid asks you to pick the files. AuroraDesk reads only the files you choose.", 13f, p.subtext)
            message.gravity = Gravity.CENTER
            empty.addView(message)
            val button = UI.button(this, "Add Photos", true) { pickMedia() }
            empty.addView(button, LinearLayout.LayoutParams(-2, -2).apply { topMargin = UI.dp(this@PhotosActivity, 16f) })
        }
    }

    private fun showSort() {
        val options = arrayOf("Newest first", "Oldest first", "Name")
        val current = when (sort) { "oldest" -> 1; "name" -> 2; else -> 0 }
        AlertDialog.Builder(this)
            .setTitle("Sort photos")
            .setSingleChoiceItems(options, current) { dialog, which ->
                sort = when (which) { 1 -> "oldest"; 2 -> "name"; else -> "newest" }
                Prefs.setPhotosSort(this, sort)
                render()
                dialog.dismiss()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun photoMenu(photo: Photo, position: Int) {
        val options = arrayOf("Open", "Share", "Remove from Photos", "Info")
        AlertDialog.Builder(this)
            .setTitle(photo.name)
            .setItems(options) { _, which ->
                when (which) {
                    0 -> openViewer(position)
                    1 -> {
                        try {
                            startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply {
                                type = photo.mime
                                putExtra(Intent.EXTRA_STREAM, Uri.parse(photo.uri))
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            }, "Share"))
                        } catch (e: Exception) {
                            UI.toast(this, "Sharing failed: ${e.message}")
                        }
                    }
                    2 -> {
                        AlertDialog.Builder(this).setTitle("Remove from Photos?")
                            .setMessage("The file stays on this device. AuroraDesk only stops showing it.")
                            .setPositiveButton("Remove") { _, _ ->
                                items.removeAt(position)
                                save(); render()
                                UI.toast(this, "Removed from Photos.")
                            }
                            .setNegativeButton("Cancel", null).show()
                    }
                    3 -> {
                        AlertDialog.Builder(this).setTitle(photo.name)
                            .setMessage("Type: ${photo.mime}\nSize: ${fmt(photo.size)}\nAdded: ${java.text.DateFormat.getDateTimeInstance().format(java.util.Date(photo.added))}\n\n${photo.uri}")
                            .setPositiveButton("OK", null).show()
                    }
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun fmt(bytes: Long): String {
        if (bytes < 1024) return "$bytes B"
        val units = arrayOf("KB", "MB", "GB")
        var value = bytes / 1024.0
        var i = 0
        while (value >= 1024 && i < units.lastIndex) { value /= 1024; i++ }
        return String.format(java.util.Locale.US, "%.1f %s", value, units[i])
    }

    // ------------------------------------------------------------------ viewer

    private var currentViewerIndex = -1

    private fun openViewer(position: Int) {
        if (position !in items.indices) return
        currentViewerIndex = position
        closeViewer()
        val photo = items[position]
        val overlay = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        val content = FrameLayout(this)
        overlay.addView(content, FrameLayout.LayoutParams(-1, -1))

        if (photo.mime.startsWith("video/")) {
            val video = VideoView(this)
            content.addView(video, FrameLayout.LayoutParams(-1, -1))
            try {
                video.setVideoURI(Uri.parse(photo.uri))
                video.setOnPreparedListener { it.isLooping = false; video.start() }
                video.setOnErrorListener { _, _, _ ->
                    UI.toast(this, "This video cannot be played.")
                    true
                }
                video.setOnCompletionListener { }
            } catch (e: Exception) {
                UI.toast(this, "Cannot open the video: ${e.message}")
            }
        } else {
            val image = ImageView(this).apply {
                scaleType = ImageView.ScaleType.MATRIX
                contentDescription = photo.name
            }
            content.addView(image, FrameLayout.LayoutParams(-1, -1))
            loadFullImage(Uri.parse(photo.uri), image)

            val matrix = Matrix()
            var scale = 1f
            var baseScale = 1f
            var lastX = 0f
            var lastY = 0f
            val scaleDetector = ScaleGestureDetector(this, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
                override fun onScale(detector: ScaleGestureDetector): Boolean {
                    scale *= detector.scaleFactor
                    scale = scale.coerceIn(0.6f, 5f)
                    matrix.setScale(scale, scale)
                    image.imageMatrix = matrix
                    return true
                }
            })
            image.setOnTouchListener { _, event ->
                scaleDetector.onTouchEvent(event)
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> { lastX = event.x; lastY = event.y }
                    MotionEvent.ACTION_MOVE -> {
                        if (event.pointerCount == 1) {
                            matrix.postTranslate(event.x - lastX, event.y - lastY)
                            image.imageMatrix = matrix
                            lastX = event.x; lastY = event.y
                        }
                    }
                }
                true
            }
            image.post {
                try {
                    val drawable = image.drawable ?: return@post
                    val bw = drawable.intrinsicWidth.toFloat().coerceAtLeast(1f)
                    val bh = drawable.intrinsicHeight.toFloat().coerceAtLeast(1f)
                    baseScale = minOf(image.width / bw, image.height / bh)
                    scale = baseScale
                    matrix.setScale(baseScale, baseScale)
                    matrix.postTranslate((image.width - bw * baseScale) / 2f, (image.height - bh * baseScale) / 2f)
                    image.imageMatrix = matrix
                } catch (e: Exception) {}
            }
        }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(UI.dp(this@PhotosActivity, 10f), UI.dp(this@PhotosActivity, 8f), UI.dp(this@PhotosActivity, 10f), UI.dp(this@PhotosActivity, 8f))
            setBackgroundColor(Color.parseColor("#99000000"))
        }
        val close = UI.iconButton(this, "\u2715", "Close") { closeViewer() }
        close.setTextColor(Color.WHITE)
        val title = UI.text(this, photo.name, 13f, Color.WHITE)
        title.maxLines = 1
        title.setPadding(UI.dp(this@PhotosActivity, 10f), 0, 0, 0)
        val share = UI.iconButton(this, "\u21AA", "Share") { sharePhoto(photo) }
        share.setTextColor(Color.WHITE)
        topBar.addView(close, LinearLayout.LayoutParams(UI.dp(this@PhotosActivity, 40f), UI.dp(this@PhotosActivity, 40f)))
        topBar.addView(title, LinearLayout.LayoutParams(0, -2, 1f))
        topBar.addView(share, LinearLayout.LayoutParams(UI.dp(this@PhotosActivity, 40f), UI.dp(this@PhotosActivity, 40f)))
        UI.applyInsetTop(this, topBar)
        overlay.addView(topBar, FrameLayout.LayoutParams(-1, -2, Gravity.TOP))

        if (items.size > 1) {
            val nav = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                setPadding(0, UI.dp(this@PhotosActivity, 8f), 0, UI.dp(this@PhotosActivity, 12f))
                setBackgroundColor(Color.parseColor("#99000000"))
            }
            val prev = UI.iconButton(this, "\u2039", "Previous photo") { openViewer((currentViewerIndex - 1 + items.size) % items.size) }
            val counter = UI.text(this, (position + 1).toString() + " / " + items.size, 12f, Color.WHITE)
            val next = UI.iconButton(this, "\u203A", "Next photo") { openViewer((currentViewerIndex + 1) % items.size) }
            prev.setTextColor(Color.WHITE); next.setTextColor(Color.WHITE)
            counter.gravity = Gravity.CENTER
            nav.addView(prev, LinearLayout.LayoutParams(UI.dp(this@PhotosActivity, 56f), UI.dp(this@PhotosActivity, 44f)))
            nav.addView(counter, LinearLayout.LayoutParams(0, -2, 1f))
            nav.addView(next, LinearLayout.LayoutParams(UI.dp(this@PhotosActivity, 56f), UI.dp(this@PhotosActivity, 44f)))
            overlay.addView(nav, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM))
        }
        (window.decorView as ViewGroup).addView(overlay, ViewGroup.LayoutParams(-1, -1))
        viewer = overlay
    }

    private fun closeViewer() {
        val v = viewer ?: return
        (window.decorView as ViewGroup).removeView(v)
        viewer = null
        currentViewerIndex = -1
    }

    private fun sharePhoto(photo: Photo) {
        try {
            startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply {
                type = photo.mime
                putExtra(Intent.EXTRA_STREAM, Uri.parse(photo.uri))
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }, "Share"))
        } catch (e: Exception) {
            UI.toast(this, "Sharing failed: ${e.message}")
        }
    }

    private fun loadFullImage(uri: Uri, target: ImageView) {
        Thread {
            try {
                val bitmap = contentResolver.openInputStream(uri)?.use { stream -> android.graphics.BitmapFactory.decodeStream(stream) }
                runOnUiThread {
                    if (bitmap != null) target.setImageBitmap(bitmap)
                    else UI.toast(this, "This image cannot be decoded.")
                }
            } catch (e: Exception) {
                runOnUiThread { UI.toast(this, "Cannot open this image: ${e.message}") }
            }
        }.start()
    }

    private fun loadThumb(photo: Photo): Bitmap? {
        thumbs.get(photo.uri)?.let { return it }
        return try {
            val bitmap = contentResolver.loadThumbnail(Uri.parse(photo.uri), android.util.Size(320, 320), null)
            thumbs.put(photo.uri, bitmap)
            bitmap
        } catch (e: Exception) {
            null
        }
    }

    override fun onDestroy() {
        closeViewer()
        super.onDestroy()
    }

    private inner class PhotoAdapter : BaseAdapter() {
        override fun getCount() = items.size
        override fun getItem(position: Int) = items[position]
        override fun getItemId(position: Int) = position.toLong()

        override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
            val photo = items[position]
            val cell = FrameLayout(this@PhotosActivity).apply {
                setBackgroundColor(p.panel2)
            }
            val image = ImageView(this@PhotosActivity).apply {
                scaleType = ImageView.ScaleType.CENTER_CROP
                contentDescription = photo.name
            }
            cell.addView(image, FrameLayout.LayoutParams(-1, -1))
            val placeholder = UI.text(this@PhotosActivity, if (photo.mime.startsWith("video/")) "\u25B6" else "\u25A3", 24f, p.subtext)
            placeholder.gravity = Gravity.CENTER
            cell.addView(placeholder, FrameLayout.LayoutParams(-1, -1))
            if (photo.mime.startsWith("video/")) {
                val badge = UI.text(this@PhotosActivity, "VIDEO", 8f, Color.WHITE, true)
                badge.gravity = Gravity.CENTER
                badge.setBackgroundColor(Color.parseColor("#99000000"))
                cell.addView(badge, FrameLayout.LayoutParams(UI.dp(this@PhotosActivity, 42f), UI.dp(this@PhotosActivity, 16f), Gravity.BOTTOM or Gravity.START).apply {
                    marginStart = UI.dp(this@PhotosActivity, 5f)
                    bottomMargin = UI.dp(this@PhotosActivity, 5f)
                })
            }
            Thread {
                val bitmap = loadThumb(photo)
                if (bitmap != null) runOnUiThread {
                    if (items.getOrNull(position)?.uri == photo.uri) {
                        image.setImageBitmap(bitmap)
                        placeholder.visibility = View.GONE
                    }
                }
            }.start()
            return cell
        }
    }

    companion object {
        private const val REQ_MEDIA = 6001
    }
}
