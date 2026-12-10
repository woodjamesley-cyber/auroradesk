package com.auroradesk.desktop

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.TextView

/** Shared visual kit for the native screens. It follows the desktop appearance setting. */
object UI {

    data class Palette(
        val dark: Boolean,
        val bg: Int,
        val panel: Int,
        val panel2: Int,
        val text: Int,
        val subtext: Int,
        val border: Int,
        val accent: Int,
        val control: Int,
        val selected: Int
    )

    fun accentColor(ctx: Context): Int = try {
        Color.parseColor(Prefs.accent(ctx))
    } catch (e: Exception) {
        Color.parseColor("#2F7BFF")
    }

    fun palette(ctx: Context): Palette {
        val dark = Prefs.theme(ctx) != "light"
        val accent = accentColor(ctx)
        return if (dark) Palette(
            dark = true,
            bg = Color.parseColor("#0E1218"),
            panel = Color.parseColor("#1B2029"),
            panel2 = Color.parseColor("#262C37"),
            text = Color.parseColor("#F2F4F8"),
            subtext = Color.parseColor("#9AA3B2"),
            border = Color.parseColor("#33FFFFFF"),
            accent = accent,
            control = Color.parseColor("#2C333F"),
            selected = Color.parseColor("#33FFFFFF")
        ) else Palette(
            dark = false,
            bg = Color.parseColor("#F3F4F7"),
            panel = Color.parseColor("#FFFFFF"),
            panel2 = Color.parseColor("#EDEFF4"),
            text = Color.parseColor("#15181D"),
            subtext = Color.parseColor("#68707D"),
            border = Color.parseColor("#22000000"),
            accent = accent,
            control = Color.parseColor("#E7EAF0"),
            selected = Color.parseColor("#1A000000")
        )
    }

    fun dp(ctx: Context, v: Float): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.resources.displayMetrics).toInt()

    fun sp(ctx: Context, v: Float): Float =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, v, ctx.resources.displayMetrics)

    fun bg(color: Int, radiusDp: Float, ctx: Context): GradientDrawable = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(ctx, radiusDp).toFloat()
    }

    fun bg(color: Int, radiusDp: Float, strokeColor: Int, ctx: Context): GradientDrawable = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(ctx, radiusDp).toFloat()
        setStroke(dp(ctx, 1f), strokeColor)
    }

    fun text(ctx: Context, value: String, sizeSp: Float, color: Int, bold: Boolean = false): TextView =
        TextView(ctx).apply {
            text = value
            setTextColor(color)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp)
            if (bold) setTypeface(Typeface.create("sans-serif", Typeface.BOLD))
            includeFontPadding = false
        }

    fun applyInsetTop(activity: Activity, view: View) {
        view.setOnApplyWindowInsetsListener { v, insets ->
            val top = if (Build.VERSION.SDK_INT >= 30)
                insets.getInsets(WindowInsets.Type.statusBars() or WindowInsets.Type.displayCutout()).top
            else @Suppress("DEPRECATION") insets.systemWindowInsetTop
            val bottom = if (Build.VERSION.SDK_INT >= 30)
                insets.getInsets(WindowInsets.Type.navigationBars()).bottom
            else @Suppress("DEPRECATION") insets.systemWindowInsetBottom
            val p = v.paddingLeft
            v.setPadding(p, top, v.paddingRight, bottom)
            insets
        }
        activity.window.decorView.requestApplyInsets()
    }

    /** A macOS style top bar: round back button, centered title and a right side slot. */
    fun topBar(activity: Activity, titleText: String, onBack: (() -> Unit)?): LinearLayout {
        val p = palette(activity)
        val bar = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(activity, 12f), dp(activity, 8f), dp(activity, 12f), dp(activity, 8f))
            setBackgroundColor(p.panel)
        }
        if (onBack != null) {
            val back = text(activity, "\u2039", 26f, p.text)
            back.gravity = Gravity.CENTER
            back.contentDescription = "Back"
            back.setOnClickListener { onBack() }
            back.background = bg(p.control, 10f, activity)
            val lp = LinearLayout.LayoutParams(dp(activity, 40f), dp(activity, 40f))
            lp.marginEnd = dp(activity, 10f)
            bar.addView(back, lp)
        }
        val title = text(activity, titleText, 17f, p.text, true)
        title.maxLines = 1
        bar.addView(title, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        return bar
    }

    fun iconButton(activity: Activity, glyph: String, description: String, onClick: () -> Unit): TextView {
        val p = palette(activity)
        return text(activity, glyph, 17f, p.text).apply {
            gravity = Gravity.CENTER
            contentDescription = description
            setOnClickListener { onClick() }
            background = bg(p.control, 10f, activity)
            minWidth = dp(activity, 40f)
            minHeight = dp(activity, 40f)
            setPadding(dp(activity, 8f), dp(activity, 4f), dp(activity, 8f), dp(activity, 4f))
        }
    }

    fun button(activity: Activity, label: String, primary: Boolean = false, onClick: () -> Unit): TextView {
        val p = palette(activity)
        return text(activity, label, 14f, if (primary) Color.WHITE else p.text, true).apply {
            gravity = Gravity.CENTER
            setPadding(dp(activity, 16f), dp(activity, 10f), dp(activity, 16f), dp(activity, 10f))
            background = bg(if (primary) p.accent else p.control, 10f, activity)
            isClickable = true
            setOnClickListener { onClick() }
            minHeight = dp(activity, 44f)
        }
    }

    fun editText(activity: Activity, hint: String, value: String = "", numeric: Boolean = false): EditText {
        val p = palette(activity)
        return EditText(activity).apply {
            this.hint = hint
            setText(value)
            setTextColor(p.text)
            setHintTextColor(p.subtext)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setSingleLine(true)
            setPadding(dp(activity, 14f), dp(activity, 10f), dp(activity, 14f), dp(activity, 10f))
            background = bg(p.panel2, 10f, activity)
            if (numeric) inputType = InputType.TYPE_CLASS_NUMBER
            minHeight = dp(activity, 44f)
        }
    }

    fun divider(activity: Activity): View = View(activity).apply {
        setBackgroundColor(palette(activity).border)
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1)
    }

    fun emptyState(activity: Activity, glyph: String, title: String, message: String): LinearLayout {
        val p = palette(activity)
        val box = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(activity, 28f), dp(activity, 28f), dp(activity, 28f), dp(activity, 28f))
        }
        box.addView(text(activity, glyph, 52f, p.subtext).apply { gravity = Gravity.CENTER })
        box.addView(text(activity, title, 20f, p.text, true).apply {
            gravity = Gravity.CENTER
            setPadding(0, dp(activity, 10f), 0, dp(activity, 6f))
        })
        box.addView(text(activity, message, 14f, p.subtext).apply {
            gravity = Gravity.CENTER
            maxWidth = dp(activity, 340f)
        })
        return box
    }

    fun toolbarRow(activity: Activity): LinearLayout = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(activity, 12f), dp(activity, 8f), dp(activity, 12f), dp(activity, 8f))
    }

    fun spacer(ctx: Context, weight: Float = 1f): View =
        View(ctx).apply { layoutParams = LinearLayout.LayoutParams(0, 1, weight) }

    fun toast(activity: Activity, text: String) {
        android.widget.Toast.makeText(activity, text, android.widget.Toast.LENGTH_SHORT).show()
    }

    fun applyEdgeToEdge(activity: Activity) {
        activity.window.statusBarColor = Color.TRANSPARENT
        activity.window.navigationBarColor = Color.TRANSPARENT
        activity.window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        if (Build.VERSION.SDK_INT >= 30) activity.window.setDecorFitsSystemWindows(false)
        val p = palette(activity)
        if (Build.VERSION.SDK_INT >= 30) {
            activity.window.insetsController?.setSystemBarsAppearance(
                if (p.dark) 0 else android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS,
                android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
            )
        }
    }

    fun makeIconTile(activity: Activity, glyph: String, color: Int, sizeDp: Float = 40f): TextView {
        val v = text(activity, glyph, sizeDp / 2f, Color.WHITE, true)
        v.gravity = Gravity.CENTER
        v.background = GradientDrawable().apply {
            colors = intArrayOf(color, darken(color, 0.72f))
            orientation = GradientDrawable.Orientation.TL_BR
            cornerRadius = dp(activity, sizeDp / 4.2f).toFloat()
        }
        val lp = LinearLayout.LayoutParams(dp(activity, sizeDp), dp(activity, sizeDp))
        v.layoutParams = lp
        return v
    }

    fun darken(color: Int, factor: Float): Int = Color.rgb(
        (Color.red(color) * factor).toInt().coerceIn(0, 255),
        (Color.green(color) * factor).toInt().coerceIn(0, 255),
        (Color.blue(color) * factor).toInt().coerceIn(0, 255)
    )
}
