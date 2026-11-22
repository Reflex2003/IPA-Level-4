const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', 'android-app');

test('native IPA Android app has an independent activity and local encrypted storage', () => {
  const manifest = fs.readFileSync(path.join(root, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  const activity = fs.readFileSync(path.join(root, 'app', 'src', 'main', 'java', 'com', 'ianmorgan', 'ipa', 'MainActivity.java'), 'utf8');
  const store = fs.readFileSync(path.join(root, 'app', 'src', 'main', 'java', 'com', 'ianmorgan', 'ipa', 'LocalStore.java'), 'utf8');
  assert.match(manifest, /<activity android:name="\.MainActivity" android:exported="true"/);
  assert.match(activity, /SQLite|LocalStore/);
  assert.match(activity, /ACTION_IMAGE_CAPTURE/);
  assert.match(activity, /RecognizerIntent\.ACTION_RECOGNIZE_SPEECH/);
  assert.match(activity, /Continuous conversation: Off/);
  assert.match(activity, /askSendButton\.performClick\(\)/);
  assert.match(activity, /speakContinuousReply/);
  assert.match(activity, /showHardwareTests/);
  assert.match(activity, /Test back camera/);
  assert.match(activity, /Test speaker/);
  assert.match(activity, /encryptSecret/);
  assert.match(activity, /AndroidKeyStore/);
  assert.match(activity, /Allow this message to use the selected cloud model/);
  assert.match(activity, /OpenAI API/);
  assert.match(activity, /Google Gemini API/);
  assert.match(activity, /bluetoothStatus/);
  assert.match(activity, /showPairedBluetooth/);
  assert.match(activity, /showHistory/);
  assert.match(activity, /repeat this question|Repeat this question/);
  assert.match(activity, /revealVisibleChildren/);
  assert.match(activity, /applyTheme/);
  assert.match(activity, /Workspace/);
  assert.match(activity, /new WebView/);
  assert.match(activity, /127\.0\.0\.1:3114/);
  assert.match(activity, /origin\.getPort\(\) != 3114/);
  assert.match(manifest, /android.permission.CAMERA/);
  assert.match(manifest, /android.permission.BLUETOOTH_CONNECT/);
  assert.match(manifest, /android.permission.RECORD_AUDIO/);
  assert.match(store, /AndroidKeyStore/);
  assert.match(store, /AES\/GCM\/NoPadding/);
  assert.match(manifest, /android:allowBackup="false"/);
});

test('web experience provides camera selection, voice input, glass styling, and scroll reveal', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '..', 'public', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.resolve(__dirname, '..', 'public', 'app.js'), 'utf8');
  const css = fs.readFileSync(path.resolve(__dirname, '..', 'public', 'styles.css'), 'utf8');
  assert.match(app, /cameraFacing = 'environment'/);
  assert.match(app, /camera-device-select/);
  assert.match(app, /SpeechRecognition \|\| window\.webkitSpeechRecognition/);
  assert.match(app, /Continuous conversation/);
  assert.match(app, /IntersectionObserver/);
  assert.match(css, /backdrop-filter: blur\(var\(--glass-blur\)\)/);
  assert.match(css, /mask-reveal-visible/);
  assert.match(css, /nav-stack-in/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(html, /id="theme-select"/);
});

test('Android Gradle wrapper and safe device-specific deploy helpers are present', () => {
  assert.ok(fs.existsSync(path.join(root, 'gradlew.bat')));
  assert.ok(fs.existsSync(path.join(root, 'gradle', 'wrapper', 'gradle-wrapper.jar')));
  const install = fs.readFileSync(path.resolve(__dirname, '..', 'tools', 'install-android-apk.js'), 'utf8');
  assert.match(install, /TECNO KN4/);
  assert.match(install, /SM-A032F/);
  assert.match(install, /More than one/);
});
