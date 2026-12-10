# AuroraDesk

A macOS-inspired desktop environment that runs as a real Android application. AuroraDesk is an original project: it is **not** macOS, it does not include Apple code or artwork, and it is not affiliated with Apple.

The desktop is a local web application inside a hardened Android WebView. Finder, Safari, Photos and Music are native Kotlin screens that use Android APIs directly. The result is one installable APK of about 2.4 MB.

- **Package:** `com.auroradesk.desktop`
- **Version:** 1.0.1 (versionCode 2)
- **Minimum Android:** 10 (API 29)
- **Target Android:** 14 (API 34)

## Download and install

1. Download `AuroraDesk-1.0.1-release-signed.apk` from the [Releases](../../releases) page.
2. Android asks you to allow installs from this source. Open **Settings → Apps → Special access → Install unknown apps** and allow your browser or file manager.
3. Open the APK and tap **Install**.
4. Start **AuroraDesk** and wait for the desktop.

The debug build (`AuroraDesk-1.0.1-debug.apk`) installs beside the release build with the package name `com.auroradesk.desktop.debug`.

## What works

### Desktop

- Desktop with wallpaper, movable and resizable windows, focus and layering, and a Dock with running indicators.
- Dock magnification: icons grow under the mouse pointer and push their neighbours aside. On a touch screen, drag a finger across the Dock. The setting can be turned off in Settings › Dock & Desktop.
- Real red, yellow and green window buttons: close, minimize, zoom. Double-click a title bar to zoom. Drag any edge or corner to resize.
- Menu bar with a system menu, app menus, Spotlight, Wi-Fi status, battery, Clock menu, Notification Center and Control Center.
- Mission Control with live window previews, per-window close buttons and desktop management.
- Up to six virtual desktops. Windows keep their desktop and position. Windows can be moved between desktops from the Window menu.
- Spotlight searches apps, settings, notes, calendar events, files and actions. Arrow keys, Enter and Escape work.
- Notification banners, a persistent Notification Center, unread badge, Do Not Disturb and per-app switches.
- Control Center with real window brightness, real media volume (Android), appearance switching, Do Not Disturb, Wi-Fi and Bluetooth status with a link to the Android panel.
- Light, dark and automatic appearance, eight accent colours, text scaling, higher contrast and reduced motion.
- Ten built-in wallpapers (two new flowing-ribbon designs), your own picture from the device, and fill, fit, stretch, centre and tile modes.
- Desktop icons for the sandbox home folder, with real create, rename, duplicate, trash and preview actions.
- Touch and mouse: drag with a finger or pointer, long-press for context menus, right-click with a mouse.

### Apps

| App | Type | What it does |
| --- | --- | --- |
| Finder | Native | Browses a real Android folder you grant with the system folder picker. Create, rename, delete, copy, move, search, sort, list/grid view and open files. |
| Safari | Native | Real WebView browser with 1–8 tabs, history, bookmarks, find in page, desktop mode, downloads, file upload and private data clearing. Saved data is SQLite. |
| Photos | Native | Grid of the photos and videos you pick, with sorting, pinch zoom, swipe, video playback, share and file information. |
| Music | Native | Plays local audio you pick, with playlist, seek, next/previous, shuffle, repeat and device volume. |
| Notes | Web | Create, edit, search, pin, export and delete notes. Autosaves to device storage. |
| Calendar | Web | Month, week and day views with real event CRUD, colours, notes and validation. Can send an event to the Android calendar app. |
| Clock | Web | World clocks with real IANA time zones, Android alarms, stopwatch with laps, and a countdown timer. |
| Calculator | Web | Real expression engine with precedence, percentages, powers, factorial, trigonometry, degrees/radians, memory and saved history. |
| Terminal | Web | Sandboxed shell with real commands: `ls cd pwd mkdir touch cat echo rm mv cp tree find grep open notify calc date whoami uname df du history theme wallpaper mission lock clear exit`. |
| App Store | Web | Honest manager for the apps bundled in this APK. It can open apps and add or remove them from the Dock. It cannot install anything from the internet. |
| Settings | Web | Appearance, wallpaper, date and time, display, sound, notifications, Dock and desktop, keyboard, accessibility, privacy, storage and About. Every switch changes a real setting. |
| Preview | Web | Opens text files from the sandbox, can edit and save them, and lists folders. |

### Android integrations

- Real Android notifications for alarms and optional app alerts.
- Daily alarms through `AlarmManager`; they are restored after a reboot.
- Calendar events can be handed to the installed Android calendar app.
- Volume through `AudioManager`; brightness changes the AuroraDesk window.
- Wi-Fi and Bluetooth state are read-only. Android does not allow an app to toggle them silently, so AuroraDesk opens the Android panel instead.

## Privacy and storage

- The desktop, its files, notes, events, settings and window layout are stored in the WebView's local storage on the device. The sandbox home folder is `/Users/aurora`.
- Finder, Photos and Music use Android's document picker. They only see the files or folders that you choose, and they keep a persistable read grant. No broad storage permission is requested.
- Native browser bookmarks and history use a small SQLite database. Browser pages are loaded by Android WebView; normal browsing traffic goes to the sites you visit.
- There is no account, analytics, telemetry or cloud upload.
- Android permissions requested: `INTERNET`, `POST_NOTIFICATIONS`, `VIBRATE`, `WAKE_LOCK`, `RECEIVE_BOOT_COMPLETED`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`. Notifications and exact alarms are optional. Camera, microphone, location, contacts and all-files access are never requested.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Alt + Space | Spotlight |
| Ctrl + W | Close active window |
| Ctrl + M | Minimize active window |
| Ctrl + N | New window or new desktop item |
| Ctrl + Alt + T | Terminal |
| Ctrl + Alt + M or F3 | Mission Control |
| Ctrl + Alt + D | Show the desktop |
| Ctrl + Alt + L | Lock screen |
| Ctrl + Alt + S | Settings |
| Ctrl + Alt + F | Finder |
| Ctrl + Alt + B | Safari |
| Ctrl + Alt + Left/Right | Previous/next desktop |
| Escape | Close the top menu or overlay |

## Build from source

Requirements: JDK 17, Android SDK platform 34 and build-tools 34.0.0, Gradle 8.9.

```bash
export ANDROID_HOME=/path/to/android-sdk
gradle :app:assembleDebug
gradle :app:assembleRelease
```

Or open the folder in Android Studio (Ladybug or newer) and build the `app` module.

The release build is signed when `keystore/auroradesk.jks` exists and the passwords are available as Gradle properties, in `local.properties`, or as environment variables:

```properties
AURORA_KEYSTORE_PASSWORD=…
AURORA_KEY_ALIAS=auroradesk
AURORA_KEY_PASSWORD=…
```

Without those values the release APK falls back to the debug signing key, which is useful for testing but not for distribution.

### Tests

```bash
node tests/run-tests.js
```

40 unit tests cover the calculator engine, the virtual file system, formatting and icons. The GitHub Actions workflow runs these tests, builds both APKs, checks them with `aapt2` and `apksigner`, uploads them as artifacts, and attaches them to a GitHub release.

### Project layout

```
app/src/main/
  AndroidManifest.xml
  java/com/auroradesk/desktop/     Native Kotlin shell and screens
    MainActivity.kt                WebView desktop host
    DesktopBridge.kt               JavaScript ↔ Android bridge
    FinderActivity.kt              SAF file manager
    BrowserActivity.kt, BrowserDb.kt
    PhotosActivity.kt
    MusicActivity.kt
    AlarmScheduler.kt, AlarmReceiver.kt, BootReceiver.kt
    Prefs.kt, NativeUi.kt, Notifications.kt
  res/                             Theme, strings, adaptive icon
  assets/desktop/
    index.html
    css/desktop.css, css/apps.css
    js/core.js, icons.js, native.js, fs.js, calc-engine.js, wm.js, shell.js
    js/apps/                       Settings, Terminal, Calculator, Notes,
                                   Calendar, Clock, App Store
tests/run-tests.js
.github/workflows/android.yml
```

## Known limitations

These are platform limits or deliberate choices. AuroraDesk does not pretend they are implemented.

- The App Store cannot install APKs or contact an app catalogue. All apps are part of the same APK. "Remove" only removes a Dock icon.
- The web apps run in one WebView. Finder, Safari, Photos and Music are full-screen Android screens, not floating windows.
- Finder is limited to the folder the user grants and to the abilities of the document provider.
- Music has no background playback service. Android can stop playback when it closes the app (stated in the app).
- Alarms use Android exact alarms. Battery optimisation and a denied exact-alarm permission can delay them.
- The timer and stopwatch only run while the Clock window is open.
- Safari denies camera and microphone requests and does not run extensions or Web Push.
- Brightness from Control Center is the AuroraDesk window brightness, not the system brightness.
- Wi-Fi and Bluetooth cannot be switched by AuroraDesk. The tiles show real status and open Android settings.
- All colours, icons and layouts are original. No Apple assets are included.
- The desktop is a simulation of a desktop experience. It is not an operating system, cannot run macOS software, and does not modify Android.

## License

Proprietary. Copyright © 2026 AuroraDesk. All rights reserved. See [LICENSE](LICENSE).

AuroraDesk is an original project. It is not macOS, not an Apple product, and is not affiliated with Apple.
