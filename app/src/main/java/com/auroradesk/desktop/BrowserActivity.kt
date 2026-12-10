package com.auroradesk.desktop

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.app.DownloadManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.TextView
import org.json.JSONArray
import java.net.URLEncoder

/**
 * Safari screen: a real WebView browser with tabs, bookmarks, history and downloads.
 * Only http(s) content is loaded in the WebView; other schemes are handed to Android.
 */
class BrowserActivity : Activity() {

    private lateinit var palette: UI.Palette
    private lateinit var root: LinearLayout
    private lateinit var content: FrameLayout
    private lateinit var urlBar: EditText
    private lateinit var progress: ProgressBar
    private lateinit var errorStrip: TextView
    private lateinit var tabsLabel: TextView
    private lateinit var backBtn: TextView
    private lateinit var forwardBtn: TextView
    private lateinit var db: BrowserDb
    private var chooserCallback: ValueCallback<Array<Uri>>? = null

    private data class Tab(var web: WebView, var title: String, var url: String)
    private val tabs = mutableListOf<Tab>()
    private var active = -1
    private var lastTabSave = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        palette = UI.palette(this)
        db = BrowserDb(this)
        UI.applyEdgeToEdge(this)
        build()

        val initial = intent.getStringExtra("url")?.takeIf { it.startsWith("http") }
            ?: savedState()?.also { restoreTabs(it) }
            ?: Prefs.browserHome(this)
        if (tabs.isEmpty()) newTab(initial)
        switchTab(0)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun build() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(palette.bg)
        }
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(UI.dp(this@BrowserActivity, 8f), UI.dp(this@BrowserActivity, 6f), UI.dp(this@BrowserActivity, 8f), UI.dp(this@BrowserActivity, 6f))
            setBackgroundColor(palette.panel)
        }
        backBtn = UI.iconButton(this, "\u2039", "Back") { goBack() }
        forwardBtn = UI.iconButton(this, "\u203A", "Forward") { activeTab()?.web?.let { if (it.canGoForward()) it.goForward() } }
        val reload = UI.iconButton(this, "\u21BB", "Reload") { activeTab()?.web?.reload() }
        backBtn.textSize = 20f
        forwardBtn.textSize = 20f

        urlBar = UI.editText(this, "Search or enter website name", "")
        urlBar.inputType = android.text.InputType.TYPE_TEXT_VARIATION_URI
        urlBar.setSingleLine(true)
        urlBar.imeOptions = android.view.inputmethod.EditorInfo.IME_ACTION_GO
        urlBar.setOnEditorActionListener { _, actionId, event ->
            if (actionId == android.view.inputmethod.EditorInfo.IME_ACTION_GO ||
                (event != null && event.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN)
            ) {
                navigateFromInput()
                true
            } else false
        }
        urlBar.setOnFocusChangeListener { _, focused ->
            if (focused) urlBar.selectAll()
        }

        tabsLabel = UI.iconButton(this, "\u25A6", "Tabs") { showTabsDialog() }
        val more = UI.iconButton(this, "\u22EF", "Browser menu") { }
        more.setOnClickListener { showMenu(more) }

        bar.addView(backBtn, LinearLayout.LayoutParams(UI.dp(this, 38f), UI.dp(this, 38f)))
        bar.addView(forwardBtn, LinearLayout.LayoutParams(UI.dp(this, 38f), UI.dp(this, 38f)))
        bar.addView(urlBar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginStart = UI.dp(this@BrowserActivity, 6f)
            marginEnd = UI.dp(this@BrowserActivity, 6f)
        })
        bar.addView(reload, LinearLayout.LayoutParams(UI.dp(this, 38f), UI.dp(this, 38f)))
        bar.addView(tabsLabel, LinearLayout.LayoutParams(UI.dp(this, 38f), UI.dp(this, 38f)))
        bar.addView(more, LinearLayout.LayoutParams(UI.dp(this, 38f), UI.dp(this, 38f)))
        UI.applyInsetTop(this, bar)
        root.addView(bar, LinearLayout.LayoutParams(-1, -2))

        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progressDrawable = android.graphics.drawable.ColorDrawable(palette.accent)
            layoutParams = LinearLayout.LayoutParams(-1, UI.dp(this@BrowserActivity, 2f))
            visibility = View.GONE
        }
        root.addView(progress)

        errorStrip = UI.text(this, "", 12f, android.graphics.Color.WHITE).apply {
            setBackgroundColor(android.graphics.Color.parseColor("#C0392B"))
            setPadding(UI.dp(this@BrowserActivity, 12f), UI.dp(this@BrowserActivity, 5f), UI.dp(this@BrowserActivity, 12f), UI.dp(this@BrowserActivity, 5f))
            visibility = View.GONE
            setOnClickListener { visibility = View.GONE }
        }
        root.addView(errorStrip, LinearLayout.LayoutParams(-1, -2))

        content = FrameLayout(this)
        root.addView(content, LinearLayout.LayoutParams(-1, 0, 1f))

        setContentView(root)
        updateToolbar()
    }

    private fun savedState(): String? = Prefs.get(this).getString("browser_tabs_json", null)

    private fun restoreTabs(json: String) {
        try {
            val arr = JSONArray(json)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                newTab(o.optString("url", Prefs.browserHome(this)))
            }
        } catch (e: Exception) {
            // Ignore damaged session data and start clean.
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun newTab(url: String) {
        if (tabs.size >= 6) {
            UI.toast(this, "Close a tab first. The browser keeps 6 tabs.")
            return
        }
        val web = WebView(this)
        web.setBackgroundColor(if (palette.dark) android.graphics.Color.parseColor("#111418") else android.graphics.Color.WHITE)
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            loadWithOverviewMode = true
            useWideViewPort = true
            mediaPlaybackRequiresUserGesture = true
            cacheMode = WebSettings.LOAD_DEFAULT
            if (Build.VERSION.SDK_INT >= 26) safeBrowsingEnabled = true
            userAgentString = "$userAgentString AuroraDeskBrowser/1.0"
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        val tab = Tab(web, "New Tab", url)
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                val scheme = uri.scheme ?: return true
                if (scheme == "http" || scheme == "https") return false
                if (scheme == "mailto" || scheme == "tel" || scheme == "sms") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (e: Exception) {
                        UI.toast(this@BrowserActivity, "No Android app can open this link.")
                    }
                } else if (scheme == "intent") {
                    try {
                        startActivity(Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME))
                    } catch (e: Exception) {
                        UI.toast(this@BrowserActivity, "This app link is not available.")
                    }
                } else {
                    UI.toast(this@BrowserActivity, "Blocked a $scheme link for safety.")
                }
                return true
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = null

            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                tab.url = url ?: tab.url
                if (active >= 0 && tabs[active] === tab) {
                    urlBar.setText(tab.url)
                    progress.visibility = View.VISIBLE
                }
            }

            override fun onPageFinished(view: WebView, url: String?) {
                tab.url = url ?: tab.url
                tab.title = view.title?.takeIf { it.isNotBlank() } ?: tab.url
                if (active >= 0 && tabs[active] === tab) {
                    urlBar.setText(tab.url)
                    progress.visibility = View.GONE
                    updateToolbar()
                    updateTabsLabel()
                }
                db.addHistory(tab.title, tab.url)
                saveTabs()
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    errorStrip.text = "This page did not load: ${error.description} (${request.url.host ?: "unknown host"})"
                    errorStrip.visibility = View.VISIBLE
                    progress.visibility = View.GONE
                    UI.toast(this@BrowserActivity, "Page failed: ${error.description}")
                }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                if (active >= 0 && tabs.getOrNull(active)?.web === view) {
                    progress.progress = newProgress
                    progress.visibility = if (newProgress >= 100) View.GONE else View.VISIBLE
                }
            }

            override fun onReceivedTitle(view: WebView, title: String?) {
                tab.title = title?.takeIf { it.isNotBlank() } ?: tab.url
                updateTabsLabel()
                saveTabs()
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                chooserCallback?.onReceiveValue(null)
                chooserCallback = filePathCallback
                return try {
                    startActivityForResult(fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        type = "*/*"; addCategory(Intent.CATEGORY_OPENABLE)
                    }, REQ_FILES)
                    true
                } catch (e: Exception) {
                    chooserCallback = null
                    UI.toast(this@BrowserActivity, "The file picker is not available.")
                    false
                }
            }

        }
        web.setDownloadListener(DownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
            try {
                val request = DownloadManager.Request(Uri.parse(url)).apply {
                    setMimeType(mimetype)
                    setTitle(URLUtil.guessFileName(url, contentDisposition, mimetype))
                    setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                        URLUtil.guessFileName(url, contentDisposition, mimetype))
                    if (userAgent != null) addRequestHeader("User-Agent", userAgent)
                }
                (getSystemService(DOWNLOAD_SERVICE) as DownloadManager).enqueue(request)
                UI.toast(this, "Download started. Android shows the progress.")
            } catch (e: Exception) {
                UI.toast(this, "Download failed: ${e.message}")
            }
        })
        tabs.add(tab)
        content.addView(web, FrameLayout.LayoutParams(-1, -1))
        web.visibility = View.GONE
        switchTab(tabs.size - 1)
        load(web, url)
    }

    private fun load(web: WebView, url: String) {
        val clean = normalize(url)
        if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
            UI.toast(this, "Only web addresses can load here.")
            return
        }
        errorStrip.visibility = View.GONE
        web.loadUrl(clean)
    }

    private fun normalize(input: String): String {
        val text = input.trim()
        if (text.isEmpty()) return Prefs.browserHome(this)
        if (text.startsWith("http://") || text.startsWith("https://")) return text
        if (text.contains(" ") || !text.contains(".")) {
            return "https://duckduckgo.com/?q=" + URLEncoder.encode(text, "UTF-8")
        }
        return "https://$text"
    }

    private fun activeTab(): Tab? = tabs.getOrNull(active)

    private fun switchTab(index: Int) {
        if (index !in tabs.indices) return
        active = index
        tabs.forEachIndexed { i, tab -> tab.web.visibility = if (i == index) View.VISIBLE else View.GONE }
        val tab = tabs[index]
        urlBar.setText(tab.url)
        updateToolbar()
        updateTabsLabel()
        tab.web.requestFocus()
    }

    private fun closeTab(index: Int) {
        val tab = tabs.getOrNull(index) ?: return
        tabs.removeAt(index)
        content.removeView(tab.web)
        tab.web.destroy()
        if (tabs.isEmpty()) {
            finish()
            overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out)
            return
        }
        switchTab(index.coerceAtMost(tabs.size - 1))
        saveTabs()
    }

    private fun updateToolbar() {
        val web = activeTab()?.web
        backBtn.alpha = if (web?.canGoBack() == true) 1f else 0.35f
        forwardBtn.alpha = if (web?.canGoForward() == true) 1f else 0.35f
    }

    private fun updateTabsLabel() {
        tabsLabel.text = tabs.size.toString()
        tabsLabel.textSize = 13f
    }

    private fun navigateFromInput() {
        val tab = activeTab() ?: return
        load(tab.web, urlBar.text.toString())
        urlBar.clearFocus()
        android.view.inputmethod.InputMethodManager::class.java.let {
            (getSystemService(INPUT_METHOD_SERVICE) as android.view.inputmethod.InputMethodManager).hideSoftInputFromWindow(urlBar.windowToken, 0)
        }
    }

    private fun goBack() {
        val web = activeTab()?.web
        if (web != null && web.canGoBack()) web.goBack()
        else if (tabs.size > 1) closeTab(active)
        else {
            finish()
            overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out)
        }
    }

    @Deprecated("Deprecated in Android")
    override fun onBackPressed() = goBack()

    private fun showTabsDialog() {
        val titles = tabs.mapIndexed { i, t -> (if (i == active) "\u25CF " else "\u25CB ") + t.title.take(48) }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("Tabs (${tabs.size}/6)")
            .setItems(titles) { _, which -> switchTab(which) }
            .setPositiveButton("New Tab") { _, _ -> newTab(Prefs.browserHome(this)) }
            .setNegativeButton("Close Tab") { _, _ -> closeTab(active) }
            .setNeutralButton("Cancel", null)
            .show()
    }

    private fun showMenu(anchor: View) {
        val menu = PopupMenu(this, anchor)
        menu.menu.add(0, 1, 0, "New Tab")
        menu.menu.add(0, 2, 1, "Bookmarks")
        menu.menu.add(0, 3, 2, "History")
        val tab = activeTab()
        val isBookmarked = tab != null && db.isBookmarked(tab.url)
        menu.menu.add(0, 4, 3, if (isBookmarked) "Remove Bookmark" else "Add Bookmark")
        menu.menu.add(0, 5, 4, "Share Page")
        menu.menu.add(0, 6, 5, "Open in Android Browser")
        menu.menu.add(0, 7, 6, "Find in Page")
        menu.menu.add(0, 8, 7, "Home Page")
        menu.menu.add(0, 9, 8, "Set Home Page\u2026")
        menu.menu.add(0, 10, 9, "Clear Browsing Data\u2026")
        menu.menu.add(0, 11, 10, "Close Tab")
        menu.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                1 -> { newTab(Prefs.browserHome(this)); true }
                2 -> { showBookmarks(); true }
                3 -> { showHistory(); true }
                4 -> {
                    val t = activeTab()
                    if (t == null) UI.toast(this, "No page is open.")
                    else if (isBookmarked) { db.removeBookmark(t.url); UI.toast(this, "Bookmark removed.") }
                    else { db.addBookmark(t.title, t.url); UI.toast(this, "Bookmark added.") }
                    true
                }
                5 -> {
                    val t = activeTab()
                    if (t != null) {
                        startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_TEXT, t.url)
                        }, "Share page"))
                    }
                    true
                }
                6 -> {
                    activeTab()?.url?.let { url ->
                        try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                        catch (e: Exception) { UI.toast(this, "No external browser is available.") }
                    }
                    true
                }
                7 -> { findInPage(); true }
                8 -> { activeTab()?.let { load(it.web, Prefs.browserHome(this)) }; true }
                9 -> { setHomePage(); true }
                10 -> { clearBrowsingData(); true }
                11 -> { closeTab(active); true }
                else -> false
            }
        }
        menu.show()
    }

    private fun showBookmarks() {
        val list = db.bookmarks()
        if (list.isEmpty()) {
            AlertDialog.Builder(this).setTitle("Bookmarks")
                .setMessage("No bookmarks yet. Open a page and choose Add Bookmark from the menu.")
                .setPositiveButton("OK", null).show()
            return
        }
        val labels = list.map { it.title.take(36) + "\n" + it.url.take(60) }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("Bookmarks")
            .setItems(labels) { _, which ->
                val b = list[which]
                activeTab()?.let { load(it.web, b.url) }
            }
            .setNeutralButton("Remove") { _, _ ->
                val names = list.map { it.title }.toTypedArray()
                AlertDialog.Builder(this).setTitle("Remove bookmark").setItems(names) { _, w ->
                    db.removeBookmark(list[w].url)
                    UI.toast(this, "Bookmark removed.")
                }.show()
            }
            .setPositiveButton("New Tab") { _, _ ->
                val b = db.bookmarks().firstOrNull()
                if (b != null) newTab(b.url)
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun showHistory() {
        val list = db.history()
        if (list.isEmpty()) {
            AlertDialog.Builder(this).setTitle("History")
                .setMessage("No browsing history yet.")
                .setPositiveButton("OK", null).show()
            return
        }
        val labels = list.map {
            it.title.take(34) + "\n" + android.text.format.DateFormat.getDateFormat(this).format(java.util.Date(it.visited))
        }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("History")
            .setItems(labels) { _, which ->
                activeTab()?.let { load(it.web, list[which].url) }
            }
            .setNeutralButton("Clear All") { _, _ ->
                AlertDialog.Builder(this).setTitle("Clear history?").setMessage("This removes the browser history from this device.")
                    .setPositiveButton("Clear") { _, _ -> db.clearHistory(); UI.toast(this, "History cleared.") }
                    .setNegativeButton("Cancel", null).show()
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun findInPage() {
        val web = activeTab()?.web ?: return
        val input = UI.editText(this, "Find on page")
        val dialog = AlertDialog.Builder(this)
            .setTitle("Find in page")
            .setView(input)
            .setPositiveButton("Find") { _, _ ->
                val text = input.text.toString().trim()
                if (text.isNotEmpty()) {
                    web.findAllAsync(text)
                    UI.toast(this, "Highlights are shown for \"$text\".")
                }
            }
            .setNeutralButton("Next") { _, _ ->
                val text = input.text.toString().trim()
                if (text.isNotEmpty()) web.findNext(true)
            }
            .setNegativeButton("Close", null)
            .create()
        dialog.show()
    }

    private fun setHomePage() {
        val input = UI.editText(this, "Home page URL", Prefs.browserHome(this))
        AlertDialog.Builder(this)
            .setTitle("Set home page")
            .setView(input)
            .setPositiveButton("Save") { _, _ ->
                val value = normalize(input.text.toString())
                if (!value.startsWith("http")) { UI.toast(this, "Enter a web address."); return@setPositiveButton }
                Prefs.setBrowserHome(this, value)
                UI.toast(this, "Home page saved.")
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun clearBrowsingData() {
        AlertDialog.Builder(this)
            .setTitle("Clear browsing data?")
            .setMessage("History is removed. Bookmarks are kept. Web storage and the cache are cleared.")
            .setPositiveButton("Clear") { _, _ ->
                db.clearHistory()
                tabs.forEach { it.web.clearHistory(); it.web.clearCache(true); it.web.clearFormData() }
                WebStorage.getInstance().deleteAllData()
                CookieManager.getInstance().removeAllCookies(null)
                UI.toast(this, "Browsing data cleared.")
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun saveTabs() {
        val now = System.currentTimeMillis()
        if (now - lastTabSave < 800) return
        lastTabSave = now
        try {
            val arr = JSONArray()
            tabs.forEach { arr.put(org.json.JSONObject().put("url", it.url).put("title", it.title)) }
            Prefs.get(this).edit().putString("browser_tabs_json", arr.toString()).apply()
        } catch (e: Exception) {
            // Session save is optional.
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQ_FILES) {
            var results: Array<Uri>? = null
            if (resultCode == RESULT_OK) {
                val clip = data?.clipData
                results = when {
                    clip != null -> Array(clip.itemCount) { clip.getItemAt(it).uri }
                    data?.data != null -> arrayOf(data.data!!)
                    else -> null
                }
            }
            chooserCallback?.onReceiveValue(results)
            chooserCallback = null
            return
        }
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
    }

    override fun onPause() {
        tabs.forEach { it.web.onPause() }
        saveTabs()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        tabs.forEach { it.web.onResume() }
    }

    override fun onDestroy() {
        tabs.forEach { it.web.destroy() }
        tabs.clear()
        try { db.close() } catch (e: Exception) {}
        super.onDestroy()
    }

    companion object {
        private const val REQ_FILES = 3001
    }
}
