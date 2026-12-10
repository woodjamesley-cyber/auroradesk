package com.auroradesk.desktop

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import java.io.ByteArrayInputStream
import java.io.IOException

/**
 * Hosts the AuroraDesk desktop. The desktop itself is a local web application served from
 * app assets through an https:// origin so that storage, media and service workers behave
 * like a normal secure page. Native features are exposed through [DesktopBridge].
 */
class MainActivity : Activity() {

    lateinit var webView: WebView
        private set
    private lateinit var root: FrameLayout
    private var chooserCallback: ValueCallback<Array<Uri>>? = null
    private var insetTop = 0
    private var insetBottom = 0
    private var loaded = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Notifications.ensureChannels(this)
        AlarmScheduler.repairAfterUpdate(this)

        root = FrameLayout(this)
        root.setBackgroundColor(Color.parseColor("#07090D"))
        webView = WebView(this)
        root.addView(webView, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)

        goImmersive()
        captureInsets()
        UI.applyEdgeToEdge(this)
        configureWebView()

        if (savedInstanceState == null) {
            webView.loadUrl(START_URL)
        } else {
            webView.restoreState(savedInstanceState)
        }
        loaded = true
    }

    private fun goImmersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility =
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                    View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                    View.SYSTEM_UI_FLAG_FULLSCREEN or
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        }
    }

    private fun captureInsets() {
        root.setOnApplyWindowInsetsListener { _, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val cut = insets.getInsets(WindowInsets.Type.displayCutout())
                val gestures = insets.getInsets(WindowInsets.Type.systemGestures())
                insetTop = maxOf(insets.getInsets(WindowInsets.Type.statusBars()).top, cut.top)
                insetBottom = gestures.bottom
            } else {
                @Suppress("DEPRECATION")
                insetTop = maxOf(insets.systemWindowInsetTop, insets.displayCutout?.safeInsetTop ?: 0)
                @Suppress("DEPRECATION")
                insetBottom = insets.systemWindowInsetBottom
            }
            webView.evaluateJavascript(
                "window.AuroraShell && AuroraShell.setInsets($insetTop,$insetBottom);", null
            )
            insets
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.setBackgroundColor(Color.parseColor("#07090D"))
        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = "$userAgentString AuroraDesk/1.0"
            if (Build.VERSION.SDK_INT >= 26) safeBrowsingEnabled = true
        }
        webView.isLongClickable = false
        webView.addJavascriptInterface(DesktopBridge(this, webView), "AuroraNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? = serveAsset(request.url)

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url
                if (uri.host == "aurora.local") return false
                if (uri.scheme == "http" || uri.scheme == "https") {
                    startActivity(Intent(this@MainActivity, BrowserActivity::class.java).putExtra("url", uri.toString()))
                }
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                view.evaluateJavascript(
                    "window.AuroraShell && AuroraShell.setInsets($insetTop,$insetBottom);", null
                )
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                chooserCallback?.onReceiveValue(null)
                chooserCallback = filePathCallback
                val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                }
                return try {
                    startActivityForResult(intent, REQ_FILES)
                    true
                } catch (e: Exception) {
                    chooserCallback = null
                    false
                }
            }
        }
    }

    private fun mimeFor(path: String): String = when {
        path.endsWith(".html") -> "text/html"
        path.endsWith(".js") -> "application/javascript"
        path.endsWith(".css") -> "text/css"
        path.endsWith(".svg") -> "image/svg+xml"
        path.endsWith(".png") -> "image/png"
        path.endsWith(".jpg") || path.endsWith(".jpeg") -> "image/jpeg"
        path.endsWith(".webp") -> "image/webp"
        path.endsWith(".json") -> "application/json"
        path.endsWith(".woff2") -> "font/woff2"
        path.endsWith(".ico") -> "image/x-icon"
        else -> "application/octet-stream"
    }

    private fun serveAsset(uri: Uri): WebResourceResponse? {
        if (uri.host != "aurora.local") return null
        var path = uri.path ?: "/"
        if (path == "/" || path.isEmpty()) path = "/index.html"
        if (path.contains("..")) return notFound()
        val assetPath = "desktop" + path
        return try {
            val stream = assets.open(assetPath)
            WebResourceResponse(mimeFor(path), "UTF-8", 200, "OK", mapOf(
                "Cache-Control" to "no-cache",
                "X-Content-Type-Options" to "nosniff"
            ), stream)
        } catch (e: IOException) {
            notFound()
        }
    }

    private fun notFound(): WebResourceResponse = WebResourceResponse(
        "text/plain", "UTF-8", 404, "Not Found",
        mapOf("Cache-Control" to "no-store"),
        ByteArrayInputStream("Not found".toByteArray())
    )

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

    @Deprecated("Handled through the web desktop first")
    override fun onBackPressed() {
        if (!loaded) { finish(); return }
        webView.evaluateJavascript("window.AuroraShell ? AuroraShell.onBack() : false") { value ->
            if (value != "true") {
                moveTaskToBack(true)
            }
        }
    }

    override fun onPause() {
        webView.evaluateJavascript("window.AuroraShell && AuroraShell.onPause();", null)
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.evaluateJavascript("window.AuroraShell && AuroraShell.onResume();", null)
        webView.onResume()
    }

    override fun onDestroy() {
        webView.evaluateJavascript("window.AuroraShell && AuroraShell.onShutdown();", null)
        webView.destroy()
        super.onDestroy()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        Toast.makeText(
            this,
            if (grantResults.isNotEmpty() && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED)
                "Notifications enabled" else "Notifications are off. You can enable them in Android settings.",
            Toast.LENGTH_SHORT
        ).show()
    }

    companion object {
        const val START_URL = "https://aurora.local/index.html"
        private const val REQ_FILES = 4001
    }
}
