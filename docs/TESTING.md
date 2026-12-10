# Testing record

This file separates what was tested automatically, what was checked by hand in a browser, and what still needs a physical Android device.

## Automated checks

- `node tests/run-tests.js`: 40 tests pass. They cover:
  - calculator precedence, parentheses, unary minus, powers, percentages, factorial, trigonometry, constants, formatting and error cases;
  - virtual file system creation, reading, writing, appending, copying, renaming, searching, deletion rules and trash;
  - path normalisation, byte formatting, date keys, settings merging and every app icon.
- `gradle assembleDebug assembleRelease` completes with no Kotlin errors.
- `aapt2 dump badging` reports package `com.auroradesk.desktop`, minSdk 29, targetSdk 34 and launchable activity `MainActivity`.
- `apksigner verify` passes with APK Signature Scheme v2.
- The APK is a valid ZIP with `AndroidManifest.xml`, `classes.dex`, `resources.arsc` and `assets/desktop/index.html`.

## Manual browser checks

These checks ran in a Chromium browser against the same desktop assets that are inside the APK.

- Desktop boots, wallpaper and Dock appear, menu bar clock updates.
- Dock launches Notes, Terminal, Calculator, Settings, Calendar, Clock and App Store.
- Notes creates a note, autosaves, survives a reload and restores its window.
- Terminal lists files, prints `pwd`, writes a file with redirection, reads it back, makes a folder and lists long format. The desktop icon for the new file appears.
- Calculator returns 56 for 7 × 8.
- Settings switches to dark appearance; the whole desktop updates.
- Window drag, zoom, minimize and restore work with pointer events.
- Mission Control shows all seven open windows with scaled previews and centred desktop thumbnails.
- Virtual desktops can be added, switched and removed; windows stay in their desktop.
- Spotlight finds Notes; results render and the keyboard selection works.
- Notifications create a banner, an unread badge and a stored entry.
- Control Center shows real values it can read, honest placeholders for Android-only controls, and working sliders for the web preview.
- Desktop context menu, desktop icons, file preview, delete/rename dialogs and the Preview editor open correctly.

## Not tested here

- Finder, Safari, Photos and Music were compiled but not opened on an Android device in this environment. Their permissions and provider behaviour need a device test.
- Android notifications, exact alarms, the calendar insert intent, real media volume, window brightness and document pickers need a device test.
- Phone and tablet layouts were designed with responsive breakpoints but were not photographed on hardware.
- Audio playback, video playback, pinch zoom and rotating the device need a device test.

## Device test checklist

1. Install the release APK.
2. Open every Dock app. Confirm native screens open and the back button returns to the desktop.
3. In Finder, choose a folder, create and rename a folder, copy a file, delete it, and open a text or image file.
4. In Photos, add images and a video; check thumbnails, viewer zoom, swipe and share.
5. In Music, add two audio files; check play, pause, next, seek and volume.
6. In Safari, open two tabs, bookmark a page, open history, clear data.
7. In Clock, create an alarm two minutes ahead, leave the app, and confirm the notification.
8. In Calendar, create an event and use "Add to Android Calendar".
9. Change wallpaper to a device image, reopen the app, confirm it is still set.
10. Rotate the device and check that windows stay inside the screen.
11. Test both light and dark mode and the Auto setting.
