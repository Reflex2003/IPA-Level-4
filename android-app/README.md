# IPA Android node

This is the native Android app module for IPA. It is a real Android activity, not a WebView. The development build has been installed on the TECNO KN4 (Android 16) over the phone's already-authorized wireless ADB connection.

## Implemented on the phone

- Independent local Home, Workspace, Ask, Memory, and Tasks screens. A compact five-tab icon bar keeps other tools under one grouped **More IPA tools** menu for Devices & connectivity, Phone hardware tests, Activity history, and Settings & models.
- Private local SQLite records. Memory and task titles/bodies are protected with an AES-GCM key held in Android Keystore; Android backup is disabled.
- Local deterministic commands (`help`, `status`, `remember:`, `find:`, `task:`) that do not require the laptop or Internet.
- Optional Ollama chat through a user-configured endpoint. It does not silently fall back to a cloud provider.
- Optional OpenAI or Gemini API chat. API keys are encrypted with Android Keystore, model lists can be discovered into an editable dropdown, and cloud messages require per-message approval.
- Device battery, network status, and sensor count read from Android APIs.
- User-initiated voice typing through Android's speech-recognition interface and tap-to-speak output through Android text-to-speech. Offline speech recognition depends on the installed recognizer.
- Optional continuous voice capture has an explicit On/Off control and requests microphone permission. It pauses when the app leaves the foreground.
- User-initiated still capture through the Android camera app, with a front/back picker and explicit content-URI grants for camera compatibility. The still is saved in IPA's private app folder and gets a local brightness/contrast check. This build does not do OCR, object recognition, camera setting control, or continuous camera access.
- Device Tests page reports Android camera availability; front/back buttons launch the corresponding system camera when the installed camera app honors the standard hint. It can run a user-started microphone/voice test, play a speaker test, show Bluetooth status, list paired device names after approval, and open Android Bluetooth settings.
- Four matching Forest, Arctic, Graphite, and AMOLED theme choices, glass-inspired panels, 3D section transitions, and scroll reveal animation. Motion pauses when the activity is backgrounded.
- The supplied IPA portrait is used as the Android launcher icon and in-app assistant avatar; the lettering was cropped out for readability at small sizes.
- Recent action history stores questions and replies locally with encrypted record fields. You can replay a previous question or clear the history.
- **Workspace** opens the full laptop web interface inside the APK through the explicitly configured localhost ADB reverse tunnel. It uses the existing laptop login and features; camera and microphone access are limited to that exact local IPA origin and still require Android permission. The offline native screens remain available when the laptop link is down.

## Build and install

From the project root:

```powershell
npm run android:build
npm run android:install:spark
```

`npm run android:install:a03` targets the Samsung Galaxy A03 when it is connected and authorized. The scripts identify the phone by its reported model and refuse to guess if no target or multiple matching targets are online. The build uses the Android SDK at `%LOCALAPPDATA%\Android\Sdk` and Android Studio's bundled Java when available. No separate Android Studio installation is needed for command-line builds.

The debug APK is written to `android-app\app\build\outputs\apk\debug\app-debug.apk`. It is development-signed, not a Play Store release.

## Use laptop Qwen from the phone over the current ADB link

With an authorized ADB connection and the laptop's Ollama running on its loopback port 11434:

```powershell
npm run android:ollama:phone-link:spark
```

The phone app can then use `http://127.0.0.1:11434`; **Settings → Test model connection** verifies the model list. The command creates an ADB reverse tunnel and does not publish Ollama on Wi-Fi. Remove it with `npm run android:ollama:phone-unlink:spark`. Equivalent A03 commands are available if that phone is online. ADB reverse tunnel state ends when the ADB connection is removed.

The Android app can use Termux Ollama on the phone or connect to laptop Ollama through the documented ADB reverse helper. Phone and laptop model settings are separate. The Android app is not yet paired to the laptop as a trusted peer: no shared identity, encrypted IPA sync, remote camera/file/Bluetooth/OS actions, or shared task state is included. Native local camera capture is delegated to the installed Android camera app; native Camera2 viewfinder/manual controls remain unfinished. The Workspace screen can open the web camera preview over ADB. Bluetooth discovery/control beyond reading paired-device names and opening Android settings remains unfinished.

To open the full web workspace from the APK, start the laptop server, run `npm run android:link` while the phone is authorized in ADB, then tap **Workspace** in the app. This relays only to laptop localhost and requires the laptop to stay online; it is not a trusted multi-device protocol or an offline copy of the web runtime.
