# The desktop bridge is called from JavaScript through reflection.
-keepclassmembers class com.auroradesk.desktop.DesktopBridge {
    public *;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*
