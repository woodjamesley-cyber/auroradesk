package com.auroradesk.desktop

import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Point
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.DocumentsContract
import android.text.InputType
import android.util.LruCache
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.PopupMenu
import android.widget.TextView
import java.text.DateFormat
import java.util.Date
import java.util.concurrent.Executors

/**
 * Finder: a real file browser built on the Android Storage Access Framework.
 * The user grants access to one folder tree. Every action is performed through
 * DocumentsContract and errors are reported instead of being hidden.
 */
class FinderActivity : Activity() {

    private lateinit var palette: UI.Palette
    private lateinit var titleView: TextView
    private lateinit var pathView: TextView
    private lateinit var listView: ListView
    private lateinit var gridView: GridView
    private lateinit var emptyBox: LinearLayout
    private lateinit var frame: FrameLayout
    private lateinit var listAdapter: FinderListAdapter
    private lateinit var gridAdapter: FinderGridAdapter
    private lateinit var toolbar: LinearLayout

    private var treeUri: Uri? = null
    private var treeDocId: String? = null
    private var currentDocId: String? = null
    private var rootName: String = "Folder"
    private val stack = mutableListOf<Pair<String, String>>()
    private val entries = mutableListOf<Entry>()
    private var sortMode = "name"
    private var gridMode = false
    private var clipboard: Clip? = null
    private var searchQuery: String = ""
    private var loading = false
    private val thumbs = LruCache<String, Bitmap>(64)
    private val thumbPool = Executors.newFixedThreadPool(2)
    private val mainHandler = Handler(Looper.getMainLooper())

    private data class Entry(
        val docId: String,
        val name: String,
        val mime: String,
        val size: Long,
        val modified: Long,
        val flags: Int,
        val uri: Uri
    ) {
        val isDir: Boolean get() = mime == DocumentsContract.Document.MIME_TYPE_DIR
        val canCopy: Boolean get() = flags and DocumentsContract.Document.FLAG_SUPPORTS_COPY != 0
        val canMove: Boolean get() = flags and DocumentsContract.Document.FLAG_SUPPORTS_MOVE != 0
        val canRename: Boolean get() = flags and DocumentsContract.Document.FLAG_SUPPORTS_RENAME != 0
        val canDelete: Boolean get() = flags and DocumentsContract.Document.FLAG_SUPPORTS_DELETE != 0
    }

    private data class Clip(val uri: Uri, val parent: Uri, val name: String, val move: Boolean)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        palette = UI.palette(this)
        sortMode = Prefs.finderSort(this)
        gridMode = Prefs.finderView(this) == "grid"
        UI.applyEdgeToEdge(this)
        buildLayout()

        val stored = Prefs.finderTree(this)?.let { runCatching { Uri.parse(it) }.getOrNull() }
        if (stored != null) {
            openTree(stored, askOnFailure = true)
        } else {
            showWelcome()
        }
    }

    // ------------------------------------------------------------------ layout

    private fun buildLayout() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(palette.bg)
        }

        val top = UI.topBar(this, "Finder", onBack = { goUp() })
        titleView = top.getChildAt(top.childCount - 1) as TextView
        titleView.text = "Finder"
        val choose = UI.iconButton(this, "\u2302", "Choose folder") { chooseFolder() }
        val overflow = UI.iconButton(this, "\u22EF", "More") { }
        overflow.setOnClickListener { showOverflow(overflow) }
        top.addView(choose, LinearLayout.LayoutParams(UI.dp(this, 40f), UI.dp(this, 40f)).apply { marginEnd = UI.dp(this@FinderActivity, 8f) })
        top.addView(overflow, LinearLayout.LayoutParams(UI.dp(this, 40f), UI.dp(this, 40f)))
        UI.applyInsetTop(this, top)
        root.addView(top, LinearLayout.LayoutParams(-1, -2))

        pathView = UI.text(this, "No folder selected", 12f, palette.subtext)
        pathView.setPadding(UI.dp(this, 16f), UI.dp(this, 4f), UI.dp(this, 16f), UI.dp(this, 6f))
        pathView.maxLines = 1
        root.addView(pathView, LinearLayout.LayoutParams(-1, -2))

        toolbar = UI.toolbarRow(this)
        val newFolder = UI.iconButton(this, "+", "New folder") { createFolder() }
        val search = UI.iconButton(this, "\u2315", "Search") { searchDialog() }
        val sort = UI.iconButton(this, "\u21C5", "Sort") { sortDialog() }
        val view = UI.iconButton(this, if (gridMode) "\u2630" else "\u25A6", "Toggle view") { }
        view.tag = "viewToggle"
        view.setOnClickListener { toggleView(view) }
        toolbar.addView(newFolder, LinearLayout.LayoutParams(UI.dp(this, 40f), UI.dp(this, 40f)).apply { marginEnd = UI.dp(this@FinderActivity, 8f) })
        toolbar.addView(search, LinearLayout.LayoutParams(UI.dp(this, 40f), UI.dp(this, 40f)).apply { marginEnd = UI.dp(this@FinderActivity, 8f) })
        toolbar.addView(sort, LinearLayout.LayoutParams(UI.dp(this, 40f), UI.dp(this, 40f)).apply { marginEnd = UI.dp(this@FinderActivity, 8f) })
        toolbar.addView(view, LinearLayout.LayoutParams(UI.dp(this, 40f), UI.dp(this, 40f)))
        root.addView(toolbar, LinearLayout.LayoutParams(-1, -2))

        frame = FrameLayout(this)
        listView = ListView(this).apply {
            divider = null
            setPadding(UI.dp(this@FinderActivity, 8f), 0, UI.dp(this@FinderActivity, 8f), UI.dp(this@FinderActivity, 8f))
            clipToPadding = false
            setBackgroundColor(palette.bg)
        }
        gridView = GridView(this).apply {
            numColumns = 4
            horizontalSpacing = UI.dp(this@FinderActivity, 8f)
            verticalSpacing = UI.dp(this@FinderActivity, 8f)
            setPadding(UI.dp(this@FinderActivity, 12f), UI.dp(this@FinderActivity, 8f), UI.dp(this@FinderActivity, 12f), UI.dp(this@FinderActivity, 12f))
            clipToPadding = false
            setBackgroundColor(palette.bg)
        }
        listAdapter = FinderListAdapter()
        gridAdapter = FinderGridAdapter()
        listView.adapter = listAdapter
        gridView.adapter = gridAdapter
        frame.addView(listView, FrameLayout.LayoutParams(-1, -1))
        frame.addView(gridView, FrameLayout.LayoutParams(-1, -1))
        emptyBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(palette.bg)
        }
        frame.addView(emptyBox, FrameLayout.LayoutParams(-1, -1))
        root.addView(frame, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)

        listView.setOnItemClickListener { _, _, position, _ -> entries.getOrNull(position)?.let { openEntry(it) } }
        listView.setOnItemLongClickListener { _, _, position, _ ->
            entries.getOrNull(position)?.let { entryMenu(it) }
            true
        }
        gridView.setOnItemClickListener { _, _, position, _ -> entries.getOrNull(position)?.let { openEntry(it) } }
        gridView.setOnItemLongClickListener { _, _, position, _ ->
            entries.getOrNull(position)?.let { entryMenu(it) }
            true
        }
        showMode()
    }

    private fun overflowAnchor(): View = toolbar.getChildAt(toolbar.childCount - 1)

    private fun showOverflow(anchor: View) {
        val menu = PopupMenu(this, anchor)
        menu.menu.add(0, 1, 0, "New folder")
        menu.menu.add(0, 2, 1, "Search this folder")
        menu.menu.add(0, 3, 2, "Sort by name")
        menu.menu.add(0, 4, 3, "Sort by date")
        menu.menu.add(0, 5, 4, "Sort by size")
        menu.menu.add(0, 6, 5, if (gridMode) "List view" else "Grid view")
        if (clipboard != null) {
            menu.menu.add(0, 7, 6, "${if (clipboard!!.move) "Move" else "Copy"} \"${clipboard!!.name}\" here")
            menu.menu.add(0, 8, 7, "Cancel pending ${if (clipboard!!.move) "move" else "copy"}")
        }
        menu.menu.add(0, 9, 8, "Choose another folder")
        menu.menu.add(0, 10, 9, "Refresh")
        menu.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                1 -> { createFolder(); true }
                2 -> { searchDialog(); true }
                3 -> { setSort("name"); true }
                4 -> { setSort("date"); true }
                5 -> { setSort("size"); true }
                6 -> { toggleView(anchor); true }
                7 -> { pasteClipboard(); true }
                8 -> { clipboard = null; showMode(); true }
                9 -> { chooseFolder(); true }
                10 -> { refresh(); true }
                else -> false
            }
        }
        menu.show()
    }

    // ------------------------------------------------------------------ folder access

    private fun showWelcome(message: String? = null) {
        emptyBox.removeAllViews()
        entries.clear()
        listAdapter.notifyDataSetChanged()
        gridAdapter.notifyDataSetChanged()
        pathView.text = "No folder selected"
        titleView.text = "Finder"
        emptyBox.visibility = View.VISIBLE
        listView.visibility = View.GONE
        gridView.visibility = View.GONE
        val icon = UI.text(this, "\u25A4", 54f, palette.accent)
        icon.gravity = Gravity.CENTER
        emptyBox.addView(icon)
        val title = UI.text(this, "Choose a folder", 21f, palette.text, true)
        title.gravity = Gravity.CENTER
        title.setPadding(0, UI.dp(this, 10f), 0, UI.dp(this, 6f))
        emptyBox.addView(title)
        val text = UI.text(
            this,
            message ?: "Finder works with the folder you choose. AuroraDesk can then list, open, rename, copy, move and delete files in that folder. No other storage is read.",
            14f, palette.subtext
        )
        text.gravity = Gravity.CENTER
        text.maxWidth = UI.dp(this, 420f)
        emptyBox.addView(text)
        val button = UI.button(this, "Choose Folder", true) { chooseFolder() }
        val lp = LinearLayout.LayoutParams(-2, -2)
        lp.topMargin = UI.dp(this, 18f)
        emptyBox.addView(button, lp)
        val note = UI.text(this, "Android shows its own folder picker. The access is saved for the next start.", 12f, palette.subtext)
        note.gravity = Gravity.CENTER
        note.setPadding(0, UI.dp(this, 14f), 0, 0)
        emptyBox.addView(note)
    }

    private fun chooseFolder() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        try {
            startActivityForResult(intent, REQ_TREE)
        } catch (e: ActivityNotFoundException) {
            UI.toast(this, "Android has no folder picker on this device.")
        }
    }

    @Deprecated("Deprecated in Android but still supported")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_TREE && resultCode == RESULT_OK) {
            val uri = data?.data ?: return
            val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            try {
                contentResolver.takePersistableUriPermission(uri, flags)
            } catch (e: SecurityException) {
                try {
                    contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                } catch (second: SecurityException) {
                    UI.toast(this, "Android did not give lasting access to this folder.")
                }
            }
            openTree(uri)
        }
    }

    private fun openTree(uri: Uri, askOnFailure: Boolean = false) {
        try {
            val docId = DocumentsContract.getTreeDocumentId(uri)
            treeUri = uri
            treeDocId = docId
            currentDocId = docId
            stack.clear()
            rootName = queryDisplayName(uri, docId) ?: "Folder"
            Prefs.setFinderTree(this, uri.toString())
            searchQuery = ""
            load()
        } catch (e: Exception) {
            if (askOnFailure) {
                Prefs.setFinderTree(this, null)
                showWelcome("The saved folder is no longer available. Choose it again.")
            } else {
                UI.toast(this, "Cannot open this folder: ${e.message ?: e.javaClass.simpleName}")
                showWelcome()
            }
        }
    }

    private fun queryDisplayName(uri: Uri, docId: String): String? {
        val docUri = try {
            DocumentsContract.buildDocumentUriUsingTree(uri, docId)
        } catch (e: Exception) {
            return null
        }
        return try {
            contentResolver.query(
                docUri,
                arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME),
                null, null, null
            )?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
        } catch (e: Exception) {
            null
        }
    }

    // ------------------------------------------------------------------ listing

    private fun childrenUri(docId: String): Uri? {
        val tree = treeUri ?: return null
        return try {
            DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId)
        } catch (e: Exception) {
            null
        }
    }

    private fun docUri(docId: String): Uri? {
        val tree = treeUri ?: return null
        return try {
            DocumentsContract.buildDocumentUriUsingTree(tree, docId)
        } catch (e: Exception) {
            null
        }
    }

    private fun load() {
        val uri = currentDocId?.let { childrenUri(it) }
        if (uri == null) {
            showWelcome()
            return
        }
        if (loading) return
        loading = true
        emptyBox.visibility = View.GONE
        try {
            val projection = arrayOf(
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE,
                DocumentsContract.Document.COLUMN_LAST_MODIFIED,
                DocumentsContract.Document.COLUMN_FLAGS
            )
            val found = mutableListOf<Entry>()
            contentResolver.query(uri, projection, null, null, null)?.use { cursor ->
                while (cursor.moveToNext()) {
                    val id = cursor.getString(0) ?: continue
                    val name = cursor.getString(1) ?: "Unnamed"
                    val mime = cursor.getString(2) ?: "application/octet-stream"
                    val size = if (cursor.isNull(3)) 0L else cursor.getLong(3)
                    val modified = if (cursor.isNull(4)) 0L else cursor.getLong(4)
                    val flags = if (cursor.isNull(5)) 0 else cursor.getInt(5)
                    val documentUri = docUri(id) ?: continue
                    found.add(Entry(id, name, mime, size, modified, flags, documentUri))
                }
            }
            entries.clear()
            entries.addAll(found)
            if (searchQuery.isNotBlank()) {
                entries.retainAll { it.name.contains(searchQuery, ignoreCase = true) }
            }
            sortEntries()
            updatePathLabel()
            listAdapter.notifyDataSetChanged()
            gridAdapter.notifyDataSetChanged()
            showListOrEmpty()
        } catch (e: SecurityException) {
            Prefs.setFinderTree(this, null)
            showWelcome("Access to the folder was removed. Choose it again to continue.")
        } catch (e: Exception) {
            UI.toast(this, "Cannot list this folder: ${e.message ?: e.javaClass.simpleName}")
            entries.clear()
            listAdapter.notifyDataSetChanged()
            gridAdapter.notifyDataSetChanged()
            showListOrEmpty()
        } finally {
            loading = false
        }
    }

    private fun refresh() {
        if (treeUri == null) {
            chooseFolder()
        } else {
            load()
        }
    }

    private fun sortEntries() {
        val comparator = when (sortMode) {
            "date" -> compareByDescending<Entry> { it.modified }.thenBy { it.name.lowercase() }
            "size" -> compareByDescending<Entry> { it.size }.thenBy { it.name.lowercase() }
            else -> compareBy<Entry> { it.name.lowercase() }
        }
        entries.sortWith(compareByDescending<Entry> { it.isDir }.then(comparator))
    }

    private fun setSort(mode: String) {
        sortMode = mode
        Prefs.setFinderSort(this, mode)
        sortEntries()
        listAdapter.notifyDataSetChanged()
        gridAdapter.notifyDataSetChanged()
        UI.toast(this, "Sorted by $mode")
    }

    private fun updatePathLabel() {
        val parts = mutableListOf(rootName)
        stack.forEach { parts.add(it.first) }
        titleView.text = stack.lastOrNull()?.first ?: "Finder"
        pathView.text = if (searchQuery.isBlank()) parts.joinToString("  \u203A  ")
        else "${parts.joinToString("  \u203A  ")}   \u2014 search: $searchQuery"
    }

    private fun showMode() {
        listView.visibility = if (gridMode) View.GONE else View.VISIBLE
        gridView.visibility = if (gridMode) View.VISIBLE else View.GONE
        showListOrEmpty()
    }

    private fun showListOrEmpty() {
        val hasEntries = entries.isNotEmpty()
        emptyBox.visibility = if (hasEntries) View.GONE else View.VISIBLE
        listView.visibility = if (hasEntries && !gridMode) View.VISIBLE else View.GONE
        gridView.visibility = if (hasEntries && gridMode) View.VISIBLE else View.GONE
        if (!hasEntries) {
            emptyBox.removeAllViews()
            val glyph = UI.text(this, if (searchQuery.isBlank()) "\u25A4" else "\u2315", 44f, palette.subtext)
            glyph.gravity = Gravity.CENTER
            emptyBox.addView(glyph)
            val label = UI.text(
                this,
                if (searchQuery.isBlank()) "This folder is empty" else "No file matches \"$searchQuery\"",
                18f, palette.text, true
            )
            label.gravity = Gravity.CENTER
            label.setPadding(0, UI.dp(this, 8f), 0, 0)
            emptyBox.addView(label)
            if (searchQuery.isNotBlank()) {
                val clear = UI.button(this, "Clear search") { searchQuery = ""; load() }
                val lp = LinearLayout.LayoutParams(-2, -2)
                lp.topMargin = UI.dp(this, 12f)
                emptyBox.addView(clear, lp)
            }
        }
        val toggle = toolbar.findViewWithTag<TextView>("viewToggle")
        toggle?.text = if (gridMode) "\u2630" else "\u25A6"
    }

    private fun toggleView(anchor: View) {
        gridMode = !gridMode
        Prefs.setFinderView(this, if (gridMode) "grid" else "list")
        showMode()
    }

    // ------------------------------------------------------------------ actions

    private fun openEntry(entry: Entry) {
        if (entry.isDir) {
            stack.add(Pair(entry.name, entry.docId))
            currentDocId = entry.docId
            searchQuery = ""
            load()
            return
        }
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(entry.uri, entry.mime)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            startActivity(intent)
        } catch (e: ActivityNotFoundException) {
            UI.toast(this, "No app on this device can open ${entry.name}.")
        } catch (e: Exception) {
            UI.toast(this, "Cannot open ${entry.name}: ${e.message}")
        }
    }

    private fun goUp() {
        if (stack.isNotEmpty()) {
            stack.removeAt(stack.size - 1)
            currentDocId = stack.lastOrNull()?.second ?: treeDocId
            searchQuery = ""
            load()
        } else {
            finish()
            overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out)
        }
    }

    @Deprecated("Handled by the system back gesture")
    override fun onBackPressed() {
        goUp()
    }

    private fun createFolder() {
        val parentId = currentDocId ?: return chooseFolder()
        val parent = docUri(parentId) ?: return
        val input = UI.editText(this, "Folder name")
        AlertDialog.Builder(this)
            .setTitle("New folder")
            .setView(input)
            .setPositiveButton("Create") { _, _ ->
                val name = input.text.toString().trim()
                if (name.isEmpty()) {
                    UI.toast(this, "Enter a folder name.")
                    return@setPositiveButton
                }
                try {
                    val created = DocumentsContract.createDocument(
                        contentResolver, parent, DocumentsContract.Document.MIME_TYPE_DIR, name
                    )
                    if (created == null) {
                        UI.toast(this, "Android did not create the folder.")
                    } else {
                        load()
                        UI.toast(this, "Created \"$name\"")
                    }
                } catch (e: Exception) {
                    UI.toast(this, "Cannot create the folder: ${e.message ?: e.javaClass.simpleName}")
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun rename(entry: Entry) {
        val input = UI.editText(this, "New name", entry.name)
        input.setSelection(entry.name.length)
        AlertDialog.Builder(this)
            .setTitle("Rename")
            .setView(input)
            .setPositiveButton("Rename") { _, _ ->
                val name = input.text.toString().trim()
                if (name.isEmpty()) {
                    UI.toast(this, "Enter a name.")
                    return@setPositiveButton
                }
                try {
                    val changed = DocumentsContract.renameDocument(contentResolver, entry.uri, name)
                    if (changed == null) UI.toast(this, "Android did not rename this file.") else {
                        load()
                        UI.toast(this, "Renamed to \"$name\"")
                    }
                } catch (e: Exception) {
                    UI.toast(this, "Rename failed: ${e.message ?: e.javaClass.simpleName}")
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun delete(entry: Entry) {
        AlertDialog.Builder(this)
            .setTitle("Delete \"${entry.name}\"?")
            .setMessage("The file is deleted from this folder. You cannot undo this action.")
            .setPositiveButton("Delete") { _, _ ->
                try {
                    if (DocumentsContract.deleteDocument(contentResolver, entry.uri)) {
                        if (clipboard?.uri == entry.uri) clipboard = null
                        load()
                        UI.toast(this, "Deleted \"${entry.name}\"")
                    } else {
                        UI.toast(this, "Android did not delete this file.")
                    }
                } catch (e: Exception) {
                    UI.toast(this, "Delete failed: ${e.message ?: e.javaClass.simpleName}")
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun startClip(entry: Entry, move: Boolean) {
        if (move && !entry.canMove) {
            UI.toast(this, "This provider does not support moving files. Copy may still work.")
            return
        }
        if (!move && !entry.canCopy) {
            UI.toast(this, "This provider does not support copying files.")
            return
        }
        val parent = currentDocId?.let { docUri(it) } ?: return
        clipboard = Clip(entry.uri, parent, entry.name, move)
        UI.toast(this, "${if (move) "Move" else "Copy"} ready. Open the target folder and choose Paste.")
    }

    private fun pasteClipboard() {
        val clip = clipboard ?: return
        val parentId = currentDocId ?: return
        val target = docUri(parentId) ?: return
        try {
            val result = if (clip.move) {
                DocumentsContract.moveDocument(contentResolver, clip.uri, clip.parent, target)
            } else {
                DocumentsContract.copyDocument(contentResolver, clip.uri, target)
            }
            if (result == null) {
                UI.toast(this, "Android did not complete the ${if (clip.move) "move" else "copy"}.")
            } else {
                clipboard = null
                load()
                UI.toast(this, "${if (clip.move) "Moved" else "Copied"} \"${clip.name}\" here.")
            }
        } catch (e: Exception) {
            UI.toast(this, "${if (clip.move) "Move" else "Copy"} failed: ${e.message ?: e.javaClass.simpleName}")
        }
    }

    private fun entryMenu(entry: Entry) {
        val options = arrayOf("Open", "Rename", "Delete", "Copy", "Move", "Info")
        AlertDialog.Builder(this)
            .setTitle(entry.name)
            .setItems(options) { _, which ->
                when (which) {
                    0 -> openEntry(entry)
                    1 -> if (entry.canRename) rename(entry) else UI.toast(this, "This provider does not allow renaming.")
                    2 -> if (entry.canDelete) delete(entry) else UI.toast(this, "This provider does not allow deleting.")
                    3 -> startClip(entry, move = false)
                    4 -> startClip(entry, move = true)
                    5 -> showInfo(entry)
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showInfo(entry: Entry) {
        val modified = if (entry.modified > 0L)
            DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(entry.modified))
        else "Unknown"
        val size = if (entry.isDir) "Folder" else formatSize(entry.size)
        AlertDialog.Builder(this)
            .setTitle(entry.name)
            .setMessage(
                "Type: ${if (entry.isDir) "Folder" else entry.mime}\n" +
                    "Size: $size\n" +
                    "Modified: $modified\n\n" +
                    "Permissions: ${if (entry.canRename) "rename " else ""}${if (entry.canDelete) "delete " else ""}${if (entry.canCopy) "copy " else ""}${if (entry.canMove) "move" else ""}".trim()
            )
            .setPositiveButton("OK", null)
            .setNeutralButton("Copy link") { _, _ ->
                val cm = getSystemService(android.content.ClipboardManager::class.java)
                cm?.setPrimaryClip(android.content.ClipData.newPlainText("File link", entry.uri.toString()))
                UI.toast(this, "File link copied.")
            }
            .show()
    }

    private fun searchDialog() {
        if (treeUri == null) return chooseFolder()
        val input = UI.editText(this, "File name")
        input.inputType = InputType.TYPE_CLASS_TEXT
        input.setText(searchQuery)
        AlertDialog.Builder(this)
            .setTitle("Search in this folder")
            .setMessage("Android providers do not always support deep search. This searches the current folder only.")
            .setView(input)
            .setPositiveButton("Search") { _, _ ->
                searchQuery = input.text.toString().trim()
                load()
            }
            .setNeutralButton("Clear") { _, _ ->
                searchQuery = ""
                load()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun sortDialog() {
        val options = arrayOf("Name", "Date", "Size")
        val index = when (sortMode) { "date" -> 1; "size" -> 2; else -> 0 }
        AlertDialog.Builder(this)
            .setTitle("Sort by")
            .setSingleChoiceItems(options, index) { dialog, which ->
                setSort(when (which) { 1 -> "date"; 2 -> "size"; else -> "name" })
                dialog.dismiss()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun formatSize(bytes: Long): String {
        if (bytes <= 0) return "0 B"
        val units = arrayOf("B", "KB", "MB", "GB", "TB")
        var value = bytes.toDouble()
        var unit = 0
        while (value >= 1024 && unit < units.lastIndex) {
            value /= 1024
            unit++
        }
        return String.format(java.util.Locale.US, if (value < 10) "%.1f %s" else "%.0f %s", value, units[unit])
    }

    private fun formatDate(millis: Long): String {
        if (millis <= 0) return ""
        return DateFormat.getDateInstance(DateFormat.SHORT).format(Date(millis))
    }

    private fun iconFor(entry: Entry): Pair<String, Int> = when {
        entry.isDir -> Pair("\u25A0", palette.accent)
        entry.mime.startsWith("image/") -> Pair("\u25A3", palette.accent)
        entry.mime.startsWith("audio/") -> Pair("\u266A", palette.accent)
        entry.mime.startsWith("video/") -> Pair("\u25B6", palette.accent)
        entry.mime.startsWith("text/") -> Pair("\u2261", palette.subtext)
        entry.name.endsWith(".pdf") -> Pair("P", palette.subtext)
        entry.name.endsWith(".zip") -> Pair("\u25A6", palette.subtext)
        else -> Pair("\u25A4", palette.subtext)
    }

    // ------------------------------------------------------------------ adapters

    private fun loadThumb(entry: Entry, image: ImageView, fallback: TextView) {
        if (!entry.mime.startsWith("image/")) return
        val key = entry.uri.toString()
        thumbs.get(key)?.let {
            image.setImageBitmap(it)
            image.visibility = View.VISIBLE
            fallback.visibility = View.GONE
            return
        }
        thumbPool.execute {
            val bitmap = try {
                DocumentsContract.getDocumentThumbnail(contentResolver, entry.uri, Point(160, 160), null)
            } catch (e: Exception) {
                null
            }
            if (bitmap != null) {
                thumbs.put(key, bitmap)
                mainHandler.post {
                    image.setImageBitmap(bitmap)
                    image.visibility = View.VISIBLE
                    fallback.visibility = View.GONE
                }
            }
        }
    }

    private fun rowView(entry: Entry): LinearLayout {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(UI.dp(this@FinderActivity, 12f), UI.dp(this@FinderActivity, 10f), UI.dp(this@FinderActivity, 12f), UI.dp(this@FinderActivity, 10f))
            minimumHeight = UI.dp(this@FinderActivity, 56f)
        }
        val (glyph, color) = iconFor(entry)
        val icon = UI.text(this, glyph, 20f, color, true)
        icon.gravity = Gravity.CENTER
        val iconWrap = FrameLayout(this).apply {
            background = UI.bg(palette.control, 9f, this@FinderActivity)
            addView(icon, FrameLayout.LayoutParams(-1, -1))
            val thumb = ImageView(this@FinderActivity).apply {
                scaleType = ImageView.ScaleType.CENTER_CROP
                visibility = View.GONE
            }
            addView(thumb, FrameLayout.LayoutParams(-1, -1))
            loadThumb(entry, thumb, icon)
        }
        row.addView(iconWrap, LinearLayout.LayoutParams(UI.dp(this, 38f), UI.dp(this, 38f)).apply { marginEnd = UI.dp(this@FinderActivity, 12f) })

        val textWrap = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val name = UI.text(this, entry.name, 15f, palette.text)
        name.maxLines = 1
        textWrap.addView(name)
        val detail = UI.text(
            this,
            if (entry.isDir) "Folder" else "${formatSize(entry.size)}  ${formatDate(entry.modified)}",
            11f, palette.subtext
        )
        textWrap.addView(detail)
        row.addView(textWrap, LinearLayout.LayoutParams(0, -2, 1f))
        if (entry.isDir) {
            val chevron = UI.text(this, "\u203A", 20f, palette.subtext)
            row.addView(chevron)
        }
        row.isClickable = false
        return row
    }

    private fun gridCell(entry: Entry): LinearLayout {
        val cell = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(UI.dp(this@FinderActivity, 6f), UI.dp(this@FinderActivity, 10f), UI.dp(this@FinderActivity, 6f), UI.dp(this@FinderActivity, 10f))
            minimumHeight = UI.dp(this@FinderActivity, 96f)
        }
        val (glyph, color) = iconFor(entry)
        val icon = UI.text(this, glyph, 30f, color, true)
        icon.gravity = Gravity.CENTER
        val iconWrap = FrameLayout(this).apply {
            background = UI.bg(palette.control, 12f, this@FinderActivity)
            addView(icon, FrameLayout.LayoutParams(-1, -1))
            val thumb = ImageView(this@FinderActivity).apply {
                scaleType = ImageView.ScaleType.CENTER_CROP
                visibility = View.GONE
            }
            addView(thumb, FrameLayout.LayoutParams(-1, -1))
            loadThumb(entry, thumb, icon)
        }
        cell.addView(iconWrap, LinearLayout.LayoutParams(UI.dp(this, 54f), UI.dp(this, 54f)))
        val name = UI.text(this, entry.name, 12f, palette.text)
        name.gravity = Gravity.CENTER
        name.maxLines = 2
        name.setPadding(0, UI.dp(this@FinderActivity, 8f), 0, 0)
        cell.addView(name, LinearLayout.LayoutParams(-1, -2))
        return cell
    }

    private inner class FinderListAdapter : BaseAdapter() {
        override fun getCount() = entries.size
        override fun getItem(position: Int) = entries[position]
        override fun getItemId(position: Int) = position.toLong()
        override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View =
            rowView(entries[position])
    }

    private inner class FinderGridAdapter : BaseAdapter() {
        override fun getCount() = entries.size
        override fun getItem(position: Int) = entries[position]
        override fun getItemId(position: Int) = position.toLong()
        override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View =
            gridCell(entries[position])
    }

    override fun onDestroy() {
        thumbPool.shutdownNow()
        mainHandler.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    companion object {
        private const val REQ_TREE = 2001
    }
}
