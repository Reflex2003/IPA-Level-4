package com.ianmorgan.ipa;

import android.app.Activity;
import android.Manifest;
import android.content.Context;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.GradientDrawable;
import android.graphics.Rect;
import android.animation.ValueAnimator;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.RecognitionListener;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.AutoCompleteTextView;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ImageView;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.ArrayAdapter;
import android.widget.TextView;
import android.widget.Toast;
import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebSettings;
import android.webkit.WebChromeClient;
import android.webkit.PermissionRequest;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import android.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.nio.ByteBuffer;
import java.security.KeyStore;
import java.security.SecureRandom;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.BiConsumer;

public final class MainActivity extends Activity {
    private static final int VOICE_REQUEST = 41;
    private static final int CAMERA_REQUEST = 42;
    private static final int CONTINUOUS_VOICE_PERMISSION = 43;
    private static final int BLUETOOTH_PERMISSION = 44;
    private int BG = Color.rgb(15, 30, 25);
    private int SURFACE = Color.rgb(27, 47, 39);
    private int MINT = Color.rgb(161, 211, 174);
    private int TEXT = Color.rgb(237, 244, 237);
    private int MUTED = Color.rgb(177, 194, 181);
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private LocalStore store;
    private SharedPreferences preferences;
    private LinearLayout root;
    private LinearLayout content;
    private LinearLayout navigationBar;
    private ScrollView pageScroll;
    private String currentPage = "Home";
    private Uri pendingPhoto;
    private File pendingPhotoFile;
    private TextToSpeech textToSpeech;
    private SpeechRecognizer continuousRecognizer;
    private boolean continuousListening = false;
    private boolean continuousProcessing = false;
    private Button continuousButton;
    private Button askSendButton;
    private CheckBox cloudConsent;
    private TextView modelStatus;
    private TextView modelKeyLabel;
    private EditText modelApiKeyField;
    private WebView workspaceView;
    private PermissionRequest pendingWebPermission;
    private boolean pinDialogShown;
    private boolean relockOnStart = true;
    private long stoppedAt;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG);
        store = new LocalStore(this); preferences = getSharedPreferences("ipa", MODE_PRIVATE);
        applyTheme(preferences.getString("theme", "forest"));
        textToSpeech = new TextToSpeech(this, status -> { if (status == TextToSpeech.SUCCESS) textToSpeech.setLanguage(Locale.getDefault()); });
        root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(BG);
        content = new LinearLayout(this); content.setOrientation(LinearLayout.VERTICAL); content.setPadding(dp(20), dp(16), dp(20), dp(18));
        pageScroll = new ScrollView(this); pageScroll.setFillViewport(true); pageScroll.addView(content); pageScroll.setOnScrollChangeListener((View v, int x, int y, int oldX, int oldY) -> revealVisibleChildren()); root.addView(pageScroll, new LinearLayout.LayoutParams(-1, 0, 1));
        root.addView(navigation()); setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> { Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()); view.setPadding(0, bars.top, 0, bars.bottom); return insets; });
        ViewCompat.requestApplyInsets(root); showPage("Home");
    }

    @Override protected void onStart() { super.onStart(); if (relockOnStart && (stoppedAt == 0 || System.currentTimeMillis() - stoppedAt > 60_000) && !pinDialogShown) showPinGate(false); }
    @Override protected void onStop() { super.onStop(); if (continuousListening) stopContinuousVoice(); stoppedAt = System.currentTimeMillis(); relockOnStart = true; }

    private void showPinGate(boolean changing) {
        if (pinDialogShown) return; pinDialogShown = true;
        LinearLayout fields = new LinearLayout(this); fields.setOrientation(LinearLayout.VERTICAL); fields.setPadding(dp(22), dp(8), dp(22), dp(4));
        EditText current = field(changing || preferences.contains("accessPinHash") ? "Current phone PIN" : "Create a phone PIN (4–8 characters)"); current.setInputType(129); fields.addView(current, match());
        EditText next = field("New PIN · letters, numbers, symbols or emoji"); next.setInputType(129); EditText confirm = field("Confirm PIN"); confirm.setInputType(129);
        if (changing || !preferences.contains("accessPinHash")) { fields.addView(next, match()); fields.addView(confirm, match()); }
        boolean setup = !preferences.contains("accessPinHash");
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle(changing ? "Change phone PIN" : setup ? "Set up this phone" : "Unlock IPA")
            .setMessage(changing ? "This PIN belongs only to this phone installation." : setup ? "Create a PIN to protect this IPA installation. You can use a different PIN on every phone." : "Enter the PIN for this phone.")
            .setView(fields).setCancelable(false).setPositiveButton(changing ? "Save PIN" : setup ? "Set PIN" : "Unlock", null).create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String entered = current.getText().toString();
            if (changing && !pinMatches(entered) || !setup && !changing && !pinMatches(entered)) { current.setError("PIN did not match."); return; }
            if (setup || changing) { String value = next.getText().toString(); if (!validPin(value)) { next.setError("Use 4–8 characters without spaces."); return; } if (!value.equals(confirm.getText().toString())) { confirm.setError("PINs do not match."); return; } savePin(value); }
            pinDialogShown = false; relockOnStart = false; dialog.dismiss(); if (changing) toast("Phone PIN changed.");
        }));
        dialog.show();
    }

    private boolean validPin(String value) { if (value == null || value.trim().isEmpty() || !value.equals(value.trim())) return false; android.icu.text.BreakIterator it = android.icu.text.BreakIterator.getCharacterInstance(Locale.ROOT); it.setText(value); int count = 0; for (int p = it.first(); (p = it.next()) != android.icu.text.BreakIterator.DONE;) count++; return count >= 4 && count <= 8; }
    private String pinHash(String pin, byte[] salt) { try { PBEKeySpec spec = new PBEKeySpec(pin.toCharArray(), salt, 150000, 256); byte[] bytes = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(); return Base64.encodeToString(bytes, Base64.NO_WRAP); } catch (Exception e) { throw new IllegalStateException("Phone PIN security is unavailable.", e); } }
    private void savePin(String pin) { byte[] salt = new byte[16]; new SecureRandom().nextBytes(salt); preferences.edit().putString("accessPinSalt", Base64.encodeToString(salt, Base64.NO_WRAP)).putString("accessPinHash", pinHash(pin, salt)).apply(); }
    private boolean pinMatches(String pin) { try { byte[] salt = Base64.decode(preferences.getString("accessPinSalt", ""), Base64.NO_WRAP); return java.security.MessageDigest.isEqual(pinHash(pin, salt).getBytes(StandardCharsets.UTF_8), preferences.getString("accessPinHash", "").getBytes(StandardCharsets.UTF_8)); } catch (Exception e) { return false; } }

    private View navigation() {
        navigationBar = new LinearLayout(this); navigationBar.setGravity(Gravity.CENTER); navigationBar.setPadding(dp(5), dp(5), dp(5), dp(5)); navigationBar.setBackground(background(SURFACE, 22)); navigationBar.setElevation(dp(9));
        addNavigationItem("Home", R.drawable.nav_home);
        addNavigationItem("Workspace", R.drawable.nav_workspace);
        addNavigationItem("Ask", R.drawable.nav_ask);
        addNavigationItem("Memory", R.drawable.nav_memory);
        addNavigationItem("Tasks", R.drawable.nav_tasks);
        addNavigationItem("More", R.drawable.nav_more);
        return navigationBar;
    }

    private void addNavigationItem(String label, int icon) {
        LinearLayout item = new LinearLayout(this); item.setOrientation(LinearLayout.VERTICAL); item.setGravity(Gravity.CENTER); item.setPadding(dp(3), dp(7), dp(3), dp(6)); item.setTag(label);
        ImageView image = new ImageView(this); image.setImageResource(icon); image.setImageTintList(ColorStateList.valueOf(MUTED));
        LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(dp(21), dp(21)); iconParams.bottomMargin = dp(3); item.addView(image, iconParams);
        TextView text = body(label, MUTED); text.setTextSize(10); text.setGravity(Gravity.CENTER); item.addView(text);
        item.setOnClickListener(v -> { if ("More".equals(label)) showMoreMenu(); else showPage(label); });
        navigationBar.addView(item, new LinearLayout.LayoutParams(0, -2, 1));
    }

    private void updateNavigationSelection(String page) {
        if (navigationBar == null) return;
        for (int i = 0; i < navigationBar.getChildCount(); i++) {
            View child = navigationBar.getChildAt(i); String label = String.valueOf(child.getTag()); boolean selected = label.equals(page);
            if (child instanceof LinearLayout) {
                LinearLayout item = (LinearLayout) child;
                item.setBackground(selected ? background(Color.argb(48, Color.red(MINT), Color.green(MINT), Color.blue(MINT)), 16) : null);
                for (int j = 0; j < item.getChildCount(); j++) {
                    View part = item.getChildAt(j);
                    if (part instanceof ImageView) ((ImageView) part).setImageTintList(ColorStateList.valueOf(selected ? MINT : MUTED));
                    if (part instanceof TextView) ((TextView) part).setTextColor(selected ? MINT : MUTED);
                }
            }
        }
    }

    private void showMoreMenu() {
        String[] groups = {"Devices & connectivity", "Phone hardware tests", "Activity history", "Settings & models"};
        String[] destinations = {"Devices", "Test", "History", "Settings"};
        new AlertDialog.Builder(this).setTitle("More IPA tools").setItems(groups, (dialog, which) -> showPage(destinations[which])).setNegativeButton("Close", null).show();
    }

    private void showPage(String page) {
        if ("Workspace".equals(page)) { showWorkspace(); return; }
        if (workspaceView != null) workspaceView.setVisibility(View.GONE);
        pageScroll.setVisibility(View.VISIBLE);
        currentPage = page; content.removeAllViews();
        updateNavigationSelection(page);
        pageScroll.scrollTo(0, 0); content.setAlpha(0.86f); content.setRotationX(2.2f); content.setCameraDistance(dp(1200));
        switch (page) {
            case "Ask": showAsk(); break;
            case "Memory": showMemory(); break;
            case "Tasks": showTasks(); break;
            case "Devices": showDevices(); break;
            case "Test": showHardwareTests(); break;
            case "History": showHistory(); break;
            case "Settings": showSettings(); break;
            default: showHome(); break;
        }
        content.animate().alpha(1f).rotationX(0f).setDuration(300).start();
        content.post(this::revealVisibleChildren);
    }

    private void showWorkspace() {
        currentPage = "Workspace"; updateNavigationSelection(currentPage); pageScroll.setVisibility(View.GONE);
        if (workspaceView == null) {
            workspaceView = new WebView(this);
            WebSettings settings = workspaceView.getSettings(); settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true); settings.setAllowFileAccess(false); settings.setAllowContentAccess(false); settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); settings.setSupportZoom(false);
            workspaceView.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) { android.net.Uri uri = request.getUrl(); if ("http".equals(uri.getScheme()) && "127.0.0.1".equals(uri.getHost())) return false; if ("https".equals(uri.getScheme())) { try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { } return true; } return true; }
                @Override public void onReceivedError(WebView view, android.webkit.WebResourceRequest request, android.webkit.WebResourceError error) { if (request.isForMainFrame()) view.loadDataWithBaseURL("http://127.0.0.1:3114", "<meta name='viewport' content='width=device-width'><body style='font:16px sans-serif;padding:24px;background:#10251e;color:#eef'>Laptop IPA is not connected.<br><br>Start IPA on the laptop, connect USB debugging, and run the Android link helper. Then tap Workspace again.</body>", "text/html", "UTF-8", null); }
            });
            workspaceView.setWebChromeClient(new WebChromeClient() {
                @Override public void onPermissionRequest(PermissionRequest request) { runOnUiThread(() -> grantWebPermissionIfAllowed(request)); }
                @Override public void onPermissionRequestCanceled(PermissionRequest request) { if (pendingWebPermission == request) pendingWebPermission = null; }
            });
            workspaceView.setBackgroundColor(BG); root.addView(workspaceView, 0, new LinearLayout.LayoutParams(-1, 0, 1));
        }
        workspaceView.setVisibility(View.VISIBLE);
        if (workspaceView.getUrl() == null) workspaceView.loadUrl("http://127.0.0.1:3114/"); else workspaceView.reload();
    }

    private void grantWebPermissionIfAllowed(PermissionRequest request) {
        android.net.Uri origin = request.getOrigin();
        if (origin == null || !"http".equals(origin.getScheme()) || !"127.0.0.1".equals(origin.getHost()) || origin.getPort() != 3114) { request.deny(); return; }
        List<String> needed = new ArrayList<>();
        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) needed.add(Manifest.permission.CAMERA);
            else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) needed.add(Manifest.permission.RECORD_AUDIO);
            else { request.deny(); return; }
        }
        List<String> missing = new ArrayList<>(); for (String permission : needed) if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) missing.add(permission);
        if (missing.isEmpty()) { request.grant(request.getResources()); return; }
        pendingWebPermission = request; requestPermissions(missing.toArray(new String[0]), 45);
    }

    private void revealVisibleChildren() {
        if (pageScroll == null || content == null) return;
        int top = pageScroll.getScrollY(), bottom = top + pageScroll.getHeight();
        for (int i = 0; i < content.getChildCount(); i++) {
            View child = content.getChildAt(i);
            if (child.getTag() != null || child.getHeight() == 0 || child.getTop() >= bottom || child.getBottom() <= top) continue;
            child.setTag("revealed"); child.setAlpha(0.35f); child.setTranslationY(dp(12)); child.setCameraDistance(dp(1000));
            Rect full = new Rect(0, 0, child.getWidth(), child.getHeight()); child.setClipBounds(new Rect(0, 0, child.getWidth(), 0));
            ValueAnimator mask = ValueAnimator.ofInt(0, child.getHeight()); mask.setDuration(420); mask.addUpdateListener(animation -> { int height = (int) animation.getAnimatedValue(); child.setClipBounds(new Rect(0, 0, child.getWidth(), height)); }); mask.addListener(new android.animation.AnimatorListenerAdapter() { @Override public void onAnimationEnd(android.animation.Animator animation) { child.setClipBounds(null); } }); mask.start();
            child.animate().alpha(1f).translationY(0).setDuration(420).start();
        }
    }

    private void showHome() {
        title("IPA", "Your private assistant node");
        TextView state = body("THIS DEVICE · ANDROID NODE", MINT); state.setTypeface(Typeface.DEFAULT, Typeface.BOLD); content.addView(state);
        card("Node status", deviceSummary());
        card("Local-first", "Memory and tasks stay on this phone. IPA can run without the laptop. A local Ollama model is optional.");
        TextView counts = body(store.list("memory").size() + " saved memories   ·   " + store.list("task").size() + " tasks", MUTED); content.addView(counts);
        LinearLayout quickActions = new LinearLayout(this); quickActions.setGravity(Gravity.CENTER); Button ask = button("Ask IPA"); ask.setOnClickListener(v -> showPage("Ask")); Button camera = button("Camera"); camera.setOnClickListener(v -> chooseCamera());
        LinearLayout.LayoutParams action = new LinearLayout.LayoutParams(0, -2, 1); action.setMargins(0, 0, dp(6), dp(10)); quickActions.addView(ask, action); LinearLayout.LayoutParams cameraAction = new LinearLayout.LayoutParams(0, -2, 1); cameraAction.setMargins(dp(6), 0, 0, dp(10)); quickActions.addView(camera, cameraAction); content.addView(quickActions, match());
        String savedPhoto = preferences.getString("lastPhoto", "");
        if (!savedPhoto.isEmpty()) {
            File photo = new File(savedPhoto);
            if (photo.isFile()) { ImageView preview = new ImageView(this); preview.setAdjustViewBounds(true); preview.setMaxHeight(dp(280)); preview.setImageURI(Uri.fromFile(photo)); content.addView(preview, match()); card("Photo check", analyzePhoto(photo)); }
        }
    }

    private void showAsk() {
        title("Ask IPA", "Local commands work offline. Ollama is used only when it is reachable.");
        avatar("Idle");
        LinearLayout transcript = new LinearLayout(this); transcript.setOrientation(LinearLayout.VERTICAL); transcript.setTag("transcript"); content.addView(transcript, match());
        card("Try", "Help · status · remember: ... · find: ... · task: ...\nVoice opens Android speech recognition; offline dictation depends on the installed service.");
        LinearLayout row = new LinearLayout(this); row.setGravity(Gravity.CENTER_VERTICAL);
        EditText input = new EditText(this); input.setSingleLine(false); input.setMinLines(1); input.setMaxLines(4); input.setHint("Message IPA"); input.setTextColor(TEXT); input.setHintTextColor(MUTED); input.setImeOptions(EditorInfo.IME_ACTION_SEND); row.addView(input, new LinearLayout.LayoutParams(0, -2, 1));
        Button mic = button("Voice"); mic.setOnClickListener(v -> startVoice()); row.addView(mic);
        continuousButton = button("Continuous conversation: Off"); continuousButton.setOnClickListener(v -> toggleContinuousVoice()); row.addView(continuousButton);
        Button send = button("Send"); askSendButton = send; row.addView(send); content.addView(row, match());
        cloudConsent = new CheckBox(this); cloudConsent.setText("Allow this message to use the selected cloud model"); cloudConsent.setTextColor(MUTED); cloudConsent.setVisibility(isCloudProvider(preferences.getString("provider", "ollama")) ? View.VISIBLE : View.GONE); content.addView(cloudConsent, match());
        TextView chatStatus = body("", MUTED); chatStatus.setTag("ask-chat-status"); content.addView(chatStatus, match());
        send.setOnClickListener(v -> { String message = input.getText().toString().trim(); if (!message.isEmpty()) { boolean cloud = isCloudProvider(preferences.getString("provider", "ollama")); if (cloud && (cloudConsent == null || !cloudConsent.isChecked())) { if (continuousProcessing) stopContinuousVoice(); chatStatus.setText("Allow this message to use the cloud model, then tap Send again. Your message is still here."); addChat(transcript, "IPA", "I’m ready to send this to your selected cloud model. Please approve this message below and tap Send again."); return; } if (cloud && cloudConsent != null) cloudConsent.setChecked(false); input.setText(""); addChat(transcript, "You", message); store.add("history", "You asked", message); avatar("Thinking"); chatStatus.setText("IPA is connecting to your selected model…"); send.setEnabled(false); askIpa(message, (answer, failed) -> { send.setEnabled(true); chatStatus.setText(failed ? "Model did not answer. See the message above and check Settings → Models." : "Response ready."); addChat(transcript, "IPA", answer); store.add("history", "IPA replied", answer); avatar(failed ? "Warning" : "Success"); if (continuousProcessing) speakContinuousReply(answer, !cloud); }); } });
        input.setOnEditorActionListener((v, action, event) -> { if (action == EditorInfo.IME_ACTION_SEND) { send.performClick(); return true; } return false; });
    }

    private void askIpa(String prompt, BiConsumer<String, Boolean> result) {
        String provider = preferences.getString("provider", "ollama");
        String endpoint = preferences.getString("endpoint", "http://127.0.0.1:11434");
        worker.execute(() -> {
            String answer; boolean failed = false;
            try {
                String model = preferences.getString("model", "qwen3:4b"); String apiKey = storedProviderKey(provider);
                if (model.isBlank()) throw new IllegalStateException("Choose or connect a model in Settings → Models first.");
                if (isCloudProvider(provider) && apiKey.isBlank()) throw new IllegalStateException("Add the required API key in Settings → Models, then connect the model.");
                if ("openai".equals(provider)) {
                    String address = endpoint.isBlank() ? "https://api.openai.com/v1/responses" : endpoint;
                    if (!address.endsWith("/responses")) address = address.replaceAll("/+$", "") + "/responses";
                    HttpURLConnection connection = post(address, apiKey, false, new JSONObject().put("model", model).put("input", prompt));
                    JSONObject response = readResponse(connection); answer = response.optString("output_text", ""); if (answer.isBlank()) { JSONArray outputs = response.optJSONArray("output"); if (outputs != null) for (int i = 0; i < outputs.length(); i++) { JSONArray parts = outputs.getJSONObject(i).optJSONArray("content"); if (parts != null) for (int j=0;j<parts.length();j++) if ("output_text".equals(parts.getJSONObject(j).optString("type"))) answer += parts.getJSONObject(j).optString("text", ""); } }
                } else if ("gemini".equals(provider)) {
                    String base = endpoint.isBlank() ? "https://generativelanguage.googleapis.com/v1beta/models/" : endpoint.replaceAll("/+$", "/models/");
                    HttpURLConnection connection = post(base + model + ":generateContent", apiKey, true, new JSONObject().put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", new JSONArray().put(new JSONObject().put("text", prompt))))));
                    JSONObject response = readResponse(connection); JSONArray candidates = response.optJSONArray("candidates"); answer = candidates == null || candidates.length() == 0 ? "The model returned no text." : candidates.getJSONObject(0).getJSONObject("content").getJSONArray("parts").getJSONObject(0).optString("text", "The model returned no text.");
                } else if ("openrouter".equals(provider)) {
                    String base = endpoint.isBlank() ? "https://openrouter.ai/api/v1" : endpoint.replaceAll("/+$", "");
                    if (!base.endsWith("/api/v1")) base += "/api/v1";
                    JSONArray messages = new JSONArray().put(new JSONObject().put("role", "system").put("content", "You are IPA, Ian's concise personal assistant. Answer clearly and honestly."));
                    messages.put(new JSONObject().put("role", "user").put("content", prompt));
                    JSONObject response = readResponse(post(base + "/chat/completions", apiKey, false, new JSONObject().put("model", model).put("messages", messages)));
                    JSONArray choices = response.optJSONArray("choices"); answer = choices == null || choices.length() == 0 ? "The selected model returned no text." : choices.getJSONObject(0).getJSONObject("message").optString("content", "The selected model returned no text.");
                } else {
                    HttpURLConnection connection = post(endpoint.replaceAll("/+$", "") + "/api/chat", "", false, new JSONObject().put("model", model).put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", prompt))).put("stream", false));
                    answer = readResponse(connection).getJSONObject("message").optString("content", "The model returned no text.");
                }
            } catch (Exception error) {
                String fallback = offlineAnswer(prompt);
                if (fallback.startsWith("The local model is unavailable")) { answer = "I couldn't get a reply from " + provider + ". " + (error.getMessage() == null ? "Check the model connection in Settings." : error.getMessage()) + " Open Settings → Models, check the required fields, and tap Connect model."; failed = true; }
                else answer = fallback;
            }
            final String finalAnswer = answer; final boolean didFail = failed; runOnUiThread(() -> result.accept(finalAnswer, didFail));
        });
    }

    private boolean isCloudProvider(String provider) { return "openai".equals(provider) || "gemini".equals(provider) || "openrouter".equals(provider); }

    private String offlineAnswer(String prompt) {
        String text = prompt.trim(); String lower = text.toLowerCase(Locale.ROOT);
        if (lower.equals("help") || lower.equals("ipa help")) return "I can answer with a local Ollama model when it is available. Offline commands: status, remember: your note, find: words, task: a task.";
        if (lower.equals("status")) return deviceSummary();
        if (lower.startsWith("remember:")) { String note = text.substring(text.indexOf(':') + 1).trim(); if (note.isEmpty()) return "Add the note after 'remember:'."; store.add("memory", note.length() > 48 ? note.substring(0, 48) : note, note); return "Saved on this phone. You can review or delete it in Memory."; }
        if (lower.startsWith("find:")) { String query = text.substring(text.indexOf(':') + 1).trim().toLowerCase(Locale.ROOT); List<String> matches = new ArrayList<>(); for (String item : store.list("memory")) if (item.toLowerCase(Locale.ROOT).contains(query)) matches.add(item.split("\\|", 4)[1] + ": " + item.split("\\|", 4)[2]); return matches.isEmpty() ? "No matching saved memories." : String.join("\n", matches); }
        if (lower.startsWith("task:")) { String task = text.substring(text.indexOf(':') + 1).trim(); if (task.isEmpty()) return "Add a task after 'task:'."; store.add("task", task, ""); return "Task saved on this phone."; }
        return "The local model is unavailable or did not respond. IPA does not fall back to a cloud model. Try 'help' or check the Ollama endpoint in Settings.";
    }

    private void showMemory() {
        title("Memory", "Stored privately in this IPA app on this phone.");
        EditText note = field("A note to remember"); content.addView(note, match()); Button save = button("Save memory"); save.setOnClickListener(v -> { String value = note.getText().toString().trim(); if (!value.isEmpty()) { store.add("memory", value.length() > 48 ? value.substring(0, 48) : value, value); note.setText(""); showPage("Memory"); } }); content.addView(save, match());
        for (String record : store.list("memory")) { String[] parts = record.split("\\|", 4); card(parts.length > 1 ? parts[1] : "Memory", parts.length > 2 ? parts[2] : ""); long id = Long.parseLong(parts[0]); Button remove = button("Delete memory"); remove.setOnClickListener(v -> { store.remove(id); showPage("Memory"); }); content.addView(remove, match()); }
    }

    private void showTasks() {
        title("Tasks", "Simple offline tasks stored on this phone.");
        EditText task = field("Add a task"); content.addView(task, match()); Button add = button("Add task"); add.setOnClickListener(v -> { String value = task.getText().toString().trim(); if (!value.isEmpty()) { store.add("task", value, ""); showPage("Tasks"); } }); content.addView(add, match());
        for (String record : store.list("task")) { String[] parts = record.split("\\|", 4); long id = Long.parseLong(parts[0]); String label = parts.length > 1 ? parts[1] : "Task"; boolean done = parts.length > 3 && "1".equals(parts[3]); card(done ? "Done" : "To do", label); if (!done) { Button complete = button("Mark complete"); complete.setOnClickListener(v -> { store.complete(id); showPage("Tasks"); }); content.addView(complete, match()); } }
    }

    private void showDevices() {
        title("Devices", "Phone status and available hardware.");
        card("This phone", deviceSummary());
        card("Phone role", "Mobile · Camera · Sensor · Compute when available");
        Button health = button("Check phone hardware"); health.setOnClickListener(v -> showPage("Test")); content.addView(health, match());
    }

    private void showHistory() {
        title("Recent actions", "A private history stored on this phone.");
        List<String> history = store.list("history");
        if (history.isEmpty()) card("Nothing yet", "Your questions and IPA replies will appear here.");
        for (String record : history) {
            String[] parts = record.split("\\|", 4); long id = Long.parseLong(parts[0]); String label = parts.length > 1 ? parts[1] : "Action"; String detail = parts.length > 2 ? parts[2] : "";
            card(label, detail);
            if ("You asked".equals(label)) { Button repeat = button("Repeat this question"); repeat.setOnClickListener(v -> { String prompt = detail; showPage("Ask"); EditText input = findInput(); if (input != null) input.setText(prompt); }); content.addView(repeat, match()); }
        }
        Button clear = button("Clear history"); clear.setOnClickListener(v -> { for (String record : store.list("history")) store.remove(Long.parseLong(record.split("\\|", 2)[0])); showPage("History"); }); content.addView(clear, match());
    }

    private void showHardwareTests() {
        title("Device tests", "Tests run only after you choose them. Android may ask for permission.");
        String cameraSummary = "Camera information is not available.";
        try {
            CameraManager manager = getSystemService(CameraManager.class); List<String> cameras = new ArrayList<>();
            if (manager != null) for (String id : manager.getCameraIdList()) {
                CameraCharacteristics c = manager.getCameraCharacteristics(id); Integer facing = c.get(CameraCharacteristics.LENS_FACING);
                cameras.add(facing != null && facing == CameraCharacteristics.LENS_FACING_FRONT ? "Front camera available" : facing != null && facing == CameraCharacteristics.LENS_FACING_BACK ? "Back camera available" : "Other camera available");
            }
            cameraSummary = cameras.isEmpty() ? "Android reports no camera." : String.join(" · ", cameras);
        } catch (Exception error) { cameraSummary = "Camera status is unavailable on this Android version."; }
        card("Camera", cameraSummary);
        LinearLayout cameraButtons = new LinearLayout(this); cameraButtons.setGravity(Gravity.CENTER); Button back = button("Test back camera"); Button front = button("Test front camera"); cameraButtons.addView(back, new LinearLayout.LayoutParams(0, -2, 1)); cameraButtons.addView(front, new LinearLayout.LayoutParams(0, -2, 1)); content.addView(cameraButtons, match());
        back.setOnClickListener(v -> openCamera(false)); front.setOnClickListener(v -> openCamera(true));
        Button microphone = button("Test microphone with voice typing"); microphone.setOnClickListener(v -> startVoice()); content.addView(microphone, match());
        Button speaker = button("Test speaker"); speaker.setOnClickListener(v -> { if (textToSpeech == null) toast("Speech output is not ready."); else textToSpeech.speak("IPA speaker test. If you hear this, audio is working.", TextToSpeech.QUEUE_FLUSH, null, "ipa-speaker-test"); }); content.addView(speaker, match());
        BluetoothAdapter adapter = null; try { BluetoothManager manager = getSystemService(BluetoothManager.class); if (manager != null) adapter = manager.getAdapter(); } catch (Exception ignored) { }
        String bluetoothStatus; try { bluetoothStatus = adapter == null ? "No Bluetooth adapter reported." : adapter.isEnabled() ? "Bluetooth is on." : "Bluetooth is off."; } catch (SecurityException denied) { bluetoothStatus = "Android Bluetooth access has not been granted to IPA."; }
        card("Bluetooth", bluetoothStatus);
        Button paired = button("Check paired devices"); paired.setOnClickListener(v -> showPairedBluetooth()); content.addView(paired, match());
        Button bluetooth = button("Open Bluetooth settings"); bluetooth.setOnClickListener(v -> { try { startActivity(new Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS)); } catch (Exception error) { toast("Bluetooth settings could not be opened."); } }); content.addView(bluetooth, match());
        Button refresh = button("Refresh hardware status"); refresh.setOnClickListener(v -> showPage("Test")); content.addView(refresh, match());
    }

    private void showSettings() {
        title("Settings", "Model and device settings for this phone node.");
        Button changePin = button("Change this phone’s access PIN"); changePin.setOnClickListener(v -> showPinGate(true)); content.addView(changePin, match());
        TextView themeLabel = body("Appearance", MINT); themeLabel.setTypeface(Typeface.DEFAULT, Typeface.BOLD); content.addView(themeLabel);
        Spinner theme = new Spinner(this); String[] themes = {"Forest glass", "Arctic glass", "Graphite glass", "AMOLED glass"}; theme.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, themes)); String savedTheme = preferences.getString("theme", "forest"); theme.setSelection(java.util.Arrays.asList("forest", "arctic", "graphite", "amoled").indexOf(savedTheme)); theme.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() { public void onNothingSelected(android.widget.AdapterView<?> parent) { } public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) { String[] keys = {"forest", "arctic", "graphite", "amoled"}; String next = keys[position]; if (!next.equals(preferences.getString("theme", "forest"))) { preferences.edit().putString("theme", next).apply(); applyTheme(next); showPage("Settings"); } } }); content.addView(theme, match());
        Spinner provider = new Spinner(this); String[] providerLabels = {"Ollama · Termux or linked laptop", "OpenRouter · 7 popular AI models", "OpenAI API", "Google Gemini API"}; String[] providerKeys = {"ollama", "openrouter", "openai", "gemini"}; provider.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, providerLabels)); String savedProvider = preferences.getString("provider", "ollama"); int savedIndex = java.util.Arrays.asList(providerKeys).indexOf(savedProvider); provider.setSelection(Math.max(0, savedIndex)); content.addView(provider, match());
        modelKeyLabel = body("API key · required for this connection", MINT); content.addView(modelKeyLabel, match());
        modelApiKeyField = field("Paste API key · encrypted on this phone"); modelApiKeyField.setInputType(129); content.addView(modelApiKeyField, match());
        AutoCompleteTextView model = new AutoCompleteTextView(this); model.setSingleLine(true); model.setThreshold(0); model.setHint("Choose or type a model / sub-model"); model.setText(preferences.getString("model", "qwen3:4b")); content.addView(model, match());
        AutoCompleteTextView endpoint = new AutoCompleteTextView(this); endpoint.setSingleLine(true); endpoint.setHint("Optional model address"); endpoint.setText(preferences.getString("endpoint", defaultModelEndpoint(savedProvider))); endpoint.setVisibility(View.GONE); content.addView(endpoint, match());
        TextView details = body("Connection address (optional)", MUTED); details.setOnClickListener(v -> endpoint.setVisibility(endpoint.getVisibility() == View.GONE ? View.VISIBLE : View.GONE)); content.addView(details, match());
        modelStatus = body("Choose a connection method, then tap Connect model. Ollama needs an installed model; cloud methods need an API key.", MUTED); modelStatus.setTag("model-status"); content.addView(modelStatus, match());
        provider.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() { public void onNothingSelected(android.widget.AdapterView<?> parent) { } public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) { String selected = providerKeys[position]; boolean local = "ollama".equals(selected); cloudConsentVisible(selected); modelKeyLabel.setVisibility(local ? View.GONE : View.VISIBLE); modelApiKeyField.setVisibility(local ? View.GONE : View.VISIBLE); modelApiKeyField.setHint(local ? "Not needed for Ollama" : "Required · kept encrypted on this phone"); String priorDefault = defaultModelEndpoint(preferences.getString("provider", "ollama")); if (endpoint.getText().toString().isBlank() || endpoint.getText().toString().equals(priorDefault)) endpoint.setText(defaultModelEndpoint(selected)); if (!savedProvider.equals(selected)) model.setText(""); modelStatus.setText("Required: " + (local ? "an Ollama model installed on this phone or laptop link." : "API key. Model address is optional; model list can load automatically.")); } });
        Button discover = button("Find popular models"); discover.setOnClickListener(v -> discoverModels(providerKeys[provider.getSelectedItemPosition()], endpoint.getText().toString().trim(), modelApiKeyField.getText().toString().trim(), model)); content.addView(discover, match());
        Button connect = button("Connect model"); connect.setOnClickListener(v -> connectModel(providerKeys[provider.getSelectedItemPosition()], endpoint.getText().toString().trim(), model, modelApiKeyField.getText().toString().trim())); content.addView(connect, match());
        card("Privacy", "API keys are encrypted with Android Keystore. Cloud messages are sent only after you allow each message. Local Ollama stays on the configured device address.");
        card("Phone node", "This APK is a native independent app with local memory and tasks. Trusted multi-device pairing and encrypted IPA-to-IPA synchronization are not included yet.");
    }

    private void cloudConsentVisible(String provider) { if (cloudConsent != null) { cloudConsent.setVisibility("ollama".equals(provider) ? View.GONE : View.VISIBLE); cloudConsent.setChecked(false); } }

    private String defaultModelEndpoint(String provider) {
        if ("ollama".equals(provider)) return "http://127.0.0.1:11434";
        if ("openrouter".equals(provider)) return "https://openrouter.ai/api/v1";
        if ("openai".equals(provider)) return "https://api.openai.com/v1";
        return "https://generativelanguage.googleapis.com/v1beta";
    }

    private String storedProviderKey(String provider) throws Exception { String saved = preferences.getString("providerKey." + provider, ""); if (saved.isBlank() && provider.equals(preferences.getString("provider", "ollama"))) saved = preferences.getString("providerKey", ""); return decryptSecret(saved); }
    private String providerKey(String provider, String entered) throws Exception { return entered == null || entered.isBlank() ? storedProviderKey(provider) : entered; }

    private void discoverModels(String provider, String endpoint, String enteredKey, AutoCompleteTextView model) {
        worker.execute(() -> {
            try {
                List<String> names = fetchModelChoices(provider, endpoint, providerKey(provider, enteredKey));
                runOnUiThread(() -> {
                    model.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_dropdown_item_1line, names));
                    if (model.getText().toString().isBlank() && !names.isEmpty()) model.setText(names.get(0), false);
                    model.showDropDown();
                    if (modelStatus != null) modelStatus.setText(names.size() + " model choices loaded. Pick one or type its exact model ID.");
                });
            } catch (Exception error) {
                String message = error.getMessage() == null ? "Check the connection and required fields." : error.getMessage();
                runOnUiThread(() -> { if (modelStatus != null) modelStatus.setText(message); toast("Could not find models. Check the connection and required fields."); });
            }
        });
    }

    private List<String> fetchModelChoices(String provider, String endpoint, String apiKey) throws Exception {
        String base = endpoint == null || endpoint.isBlank() ? defaultModelEndpoint(provider) : endpoint.replaceAll("/+$", "");
        if ("ollama".equals(provider)) {
            HttpURLConnection connection = (HttpURLConnection) new URL(base + "/api/tags").openConnection(); connection.setConnectTimeout(5000); connection.setReadTimeout(12000);
            JSONArray entries = readResponse(connection).optJSONArray("models"); List<String> names = new ArrayList<>();
            if (entries != null) for (int i = 0; i < entries.length(); i++) { String name = entries.getJSONObject(i).optString("name", ""); if (!name.isBlank()) names.add(name); }
            return names;
        }
        if (apiKey == null || apiKey.isBlank()) throw new IllegalStateException("API key is required for this model connection.");
        boolean gemini = "gemini".equals(provider); boolean openrouter = "openrouter".equals(provider);
        if (openrouter && !base.endsWith("/api/v1")) base += "/api/v1";
        String address = openrouter ? "https://openrouter.ai/api/v1/models?sort=most-popular&output_modalities=text" : base + "/models";
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection(); connection.setConnectTimeout(6000); connection.setReadTimeout(18000);
        connection.setRequestProperty(gemini ? "x-goog-api-key" : "Authorization", gemini ? apiKey : "Bearer " + apiKey);
        JSONObject response = readResponse(connection); JSONArray entries = response.optJSONArray(gemini ? "models" : "data"); List<String> names = new ArrayList<>();
        if (entries != null) for (int i = 0; i < entries.length(); i++) { JSONObject entry = entries.getJSONObject(i); String name = entry.optString("id", entry.optString("name", "")).replaceFirst("^models/", ""); if (!name.isBlank() && !name.contains(":free")) names.add(name); }
        return openrouter && names.size() > 7 ? new ArrayList<>(names.subList(0, 7)) : names;
    }

    private void connectModel(String provider, String endpoint, AutoCompleteTextView modelField, String enteredKey) {
        if (modelStatus != null) modelStatus.setText("Connecting to model…");
        worker.execute(() -> {
            String chosen = modelField.getText().toString().trim(); String base = endpoint.isBlank() ? defaultModelEndpoint(provider) : endpoint;
            try {
                String key = providerKey(provider, enteredKey);
                if (!"ollama".equals(provider) && key.isBlank()) throw new IllegalStateException("API key is required. Add it above, then tap Connect model.");
                if ("ollama".equals(provider) && !(base.startsWith("http://127.0.0.1:") || base.startsWith("http://localhost:") || base.startsWith("https://"))) throw new IllegalStateException("For Ollama use phone localhost, the USB link, or a secure HTTPS address.");
                if (chosen.isBlank()) {
                    List<String> choices = fetchModelChoices(provider, base, key);
                    if (choices.isEmpty()) throw new IllegalStateException("No models were found. Install a model in Ollama or check the API key.");
                    chosen = "ollama".equals(provider) && choices.contains("qwen3:4b") ? "qwen3:4b" : choices.get(0);
                }
                SharedPreferences.Editor edit = preferences.edit().putString("provider", provider).putString("endpoint", base).putString("model", chosen);
                if (!enteredKey.isBlank()) edit.putString("providerKey." + provider, encryptSecret(enteredKey.trim())).putString("providerKey", encryptSecret(enteredKey.trim()));
                edit.apply();
                probeModel(provider, base, chosen, key);
                String connected = "Connected · " + chosen; String finalModel = chosen;
                runOnUiThread(() -> { modelField.setText(finalModel, false); if (modelStatus != null) modelStatus.setText(connected); cloudConsentVisible(provider); toast(connected); });
            } catch (Exception error) {
                String message = error.getMessage() == null ? "Check the model and required information." : error.getMessage();
                runOnUiThread(() -> { if (modelStatus != null) modelStatus.setText("Not connected: " + message); toast("Model connection failed. Check the required fields."); });
            }
        });
    }

    private void probeModel(String provider, String endpoint, String model, String key) throws Exception {
        if (model == null || model.isBlank()) throw new IllegalStateException("Choose a model or allow IPA to select one automatically.");
        String base = endpoint == null || endpoint.isBlank() ? defaultModelEndpoint(provider) : endpoint.replaceAll("/+$", "");
        if ("ollama".equals(provider)) {
            JSONObject result = readResponse(post(base + "/api/show", "", false, new JSONObject().put("model", model)));
            if (result.length() == 0) throw new IllegalStateException("Ollama did not confirm this model. Check its exact name.");
            return;
        }
        if ("openrouter".equals(provider)) {
            if (!base.endsWith("/api/v1")) base += "/api/v1";
            JSONObject payload = new JSONObject().put("model", model).put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", "Reply with IPA_OK.")));
            JSONObject result = readResponse(post(base + "/chat/completions", key, false, payload));
            if (result.optJSONArray("choices") == null) throw new IllegalStateException("OpenRouter returned no model reply.");
            return;
        }
        if ("openai".equals(provider)) {
            String url = base.endsWith("/responses") ? base : base + "/responses";
            JSONObject result = readResponse(post(url, key, false, new JSONObject().put("model", model).put("input", "Reply with IPA_OK.")));
            if (result.optString("output_text", "").isBlank() && result.optJSONArray("output") == null) throw new IllegalStateException("OpenAI returned no model response.");
            return;
        }
        JSONObject payload = new JSONObject().put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", new JSONArray().put(new JSONObject().put("text", "Reply with IPA_OK.")))));
        readResponse(post(base + "/models/" + model + ":generateContent", key, true, payload));
    }

    private void testConfiguredModel(String provider, String endpoint, String model, String enteredKey) {
        worker.execute(() -> {
            String result;
            try { String key = providerKey(provider, enteredKey); probeModel(provider, endpoint, model.isBlank() ? preferences.getString("model", "") : model, key); result = "Connected · " + model; }
            catch (Exception error) { result = "Not connected: " + (error.getMessage() == null ? "check the required information." : error.getMessage()); }
            String message = result; runOnUiThread(() -> { if (modelStatus != null) modelStatus.setText(message); Toast.makeText(this, message, Toast.LENGTH_LONG).show(); });
        });
    }

    private HttpURLConnection post(String address, String key, boolean gemini, JSONObject payload) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection(); connection.setRequestMethod("POST"); connection.setConnectTimeout(6000); connection.setReadTimeout(60000); connection.setDoOutput(true); connection.setRequestProperty("Content-Type", "application/json");
        if (key != null && !key.isBlank() && !gemini) connection.setRequestProperty("Authorization", "Bearer " + key); if (gemini && key != null && !key.isBlank()) connection.setRequestProperty("x-goog-api-key", key);
        try (OutputStream out = connection.getOutputStream()) { out.write(payload.toString().getBytes(StandardCharsets.UTF_8)); } return connection;
    }

    private JSONObject readResponse(HttpURLConnection connection) throws Exception { int status = connection.getResponseCode(); java.io.InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream(); byte[] bytes = stream == null ? new byte[0] : stream.readAllBytes(); connection.disconnect(); String raw = new String(bytes, StandardCharsets.UTF_8); if (status < 200 || status >= 300) { String detail = ""; try { JSONObject error = new JSONObject(raw); Object value = error.opt("error"); detail = value instanceof JSONObject ? ((JSONObject) value).optString("message", "") : String.valueOf(value == null ? "" : value); } catch (Exception ignored) { } throw new IllegalStateException("Model provider returned " + status + (detail.isBlank() ? "." : ": " + detail)); } return new JSONObject(raw); }

    private SecretKey secretKey() throws Exception { KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore"); keyStore.load(null); if (keyStore.containsAlias("ipa.provider.key.v1")) return (SecretKey) keyStore.getKey("ipa.provider.key.v1", null); KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); generator.init(new KeyGenParameterSpec.Builder("ipa.provider.key.v1", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build()); return generator.generateKey(); }
    private String encryptSecret(String value) throws Exception { Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, secretKey()); byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)); ByteBuffer bytes = ByteBuffer.allocate(cipher.getIV().length + encrypted.length).put(cipher.getIV()).put(encrypted); return Base64.encodeToString(bytes.array(), Base64.NO_WRAP); }
    private String decryptSecret(String value) throws Exception { if (value == null || value.isBlank()) return ""; byte[] bytes = Base64.decode(value, Base64.NO_WRAP); ByteBuffer buffer = ByteBuffer.wrap(bytes); byte[] iv = new byte[12]; buffer.get(iv); byte[] encrypted = new byte[buffer.remaining()]; buffer.get(encrypted); Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(128, iv)); return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8); }

    private void startVoice() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH); intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM); intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        try { startActivityForResult(intent, VOICE_REQUEST); } catch (Exception e) { toast("No speech recognition service is available on this phone."); }
    }

    private void toggleContinuousVoice() {
        if (continuousListening) { stopContinuousVoice(); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, CONTINUOUS_VOICE_PERMISSION); return; }
        beginContinuousVoice();
    }

    private void beginContinuousVoice() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { toast("No Android speech-recognition service is available."); return; }
        try {
            continuousListening = true; if (continuousButton != null) continuousButton.setText("Continuous conversation: On · Stop");
            continuousRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            continuousRecognizer.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle params) { avatar("Listening"); }
                public void onBeginningOfSpeech() { avatar("Listening"); }
                public void onRmsChanged(float rmsdB) { }
                public void onBufferReceived(byte[] buffer) { }
                public void onEndOfSpeech() { avatar("Thinking"); }
                public void onError(int error) { if (continuousListening) restartContinuousVoice(); }
                public void onResults(Bundle results) { ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); if (matches != null && !matches.isEmpty()) { EditText input = findInput(); if (input != null) input.setText(matches.get(0)); if (continuousListening) { continuousProcessing = true; if (continuousRecognizer != null) { try { continuousRecognizer.destroy(); } catch (Exception ignored) { } continuousRecognizer = null; } new Handler(Looper.getMainLooper()).postDelayed(() -> { if (continuousListening && askSendButton != null) askSendButton.performClick(); }, 120); return; } } if (continuousListening) restartContinuousVoice(); }
                public void onPartialResults(Bundle results) { ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); if (matches != null && !matches.isEmpty()) { EditText input = findInput(); if (input != null) input.setText(matches.get(0)); } }
                public void onEvent(int eventType, Bundle params) { }
            });
            listenAgain();
        } catch (Exception error) { stopContinuousVoice(); toast("Continuous voice input could not start."); }
    }

    private void listenAgain() {
        if (!continuousListening || continuousRecognizer == null) return;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH); intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM); intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-KE"); intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true); intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        try { continuousRecognizer.startListening(intent); } catch (Exception error) { stopContinuousVoice(); toast("Voice input stopped. Try again when ready."); }
    }

    private void restartContinuousVoice() { new Handler(Looper.getMainLooper()).postDelayed(this::listenAgain, 350); }

    private void stopContinuousVoice() {
        continuousListening = false; continuousProcessing = false;
        if (continuousRecognizer != null) { try { continuousRecognizer.cancel(); continuousRecognizer.destroy(); } catch (Exception ignored) { } continuousRecognizer = null; }
        if (textToSpeech != null) textToSpeech.stop(); if (continuousButton != null) continuousButton.setText("Continuous conversation: Off"); avatar("Idle");
    }

    private void speakContinuousReply(String answer, boolean resume) {
        if (textToSpeech == null) { continuousProcessing = false; if (resume) restartContinuousVoice(); else stopContinuousVoice(); return; }
        if (!resume) { stopContinuousVoice(); toast("Cloud reply complete. Approve the next message before sending it."); return; }
        textToSpeech.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
            @Override public void onStart(String id) { runOnUiThread(() -> avatar("Speaking")); }
            @Override public void onDone(String id) { runOnUiThread(() -> { continuousProcessing = false; if (continuousListening) beginContinuousVoice(); }); }
            @Override public void onError(String id) { runOnUiThread(() -> { continuousProcessing = false; if (continuousListening) beginContinuousVoice(); }); }
        });
        textToSpeech.speak(answer, TextToSpeech.QUEUE_FLUSH, null, "ipa-continuous-reply");
    }

    private void showPairedBluetooth() {
        if (android.os.Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, BLUETOOTH_PERMISSION); return; }
        try {
            BluetoothManager manager = getSystemService(BluetoothManager.class); BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null || !adapter.isEnabled()) { toast("Turn Bluetooth on in Android settings first."); return; }
            java.util.Set<android.bluetooth.BluetoothDevice> devices = adapter.getBondedDevices();
            List<String> names = new ArrayList<>(); for (android.bluetooth.BluetoothDevice device : devices) { String name = device.getName(); names.add(name == null || name.isBlank() ? "Bluetooth device" : name); }
            showPage("Test"); card("Paired devices", names.isEmpty() ? "No paired devices were reported." : String.join(" · ", names));
        } catch (SecurityException error) { toast("Android did not grant Bluetooth device access."); }
    }

    private void avatar(String state) {
        TextView indicator = (TextView) findViewWithTag("ipa-avatar-state");
        if (indicator == null) return;
        indicator.setText("IPA · " + state);
        ImageView portrait = (ImageView) findViewWithTag("ipa-avatar-image");
        if (portrait != null) {
            portrait.animate().cancel();
            if ("Listening".equals(state) || "Thinking".equals(state) || "Speaking".equals(state)) portrait.animate().scaleX(1.06f).scaleY(1.06f).setDuration(380).withEndAction(() -> portrait.animate().scaleX(1f).scaleY(1f).setDuration(420).start()).start();
            if ("Warning".equals(state)) portrait.setColorFilter(Color.rgb(255, 192, 110), android.graphics.PorterDuff.Mode.SRC_ATOP); else portrait.clearColorFilter();
        }
    }

    private View findViewWithTag(String tag) { return root == null ? null : root.findViewWithTag(tag); }

    private void testOllama(String endpoint, String model) {
        if (!(endpoint.startsWith("http://127.0.0.1:") || endpoint.startsWith("http://localhost:") || endpoint.startsWith("https://"))) { toast("Use localhost Ollama or a secure HTTPS node address."); return; }
        worker.execute(() -> {
            String message;
            try {
                HttpURLConnection connection = (HttpURLConnection) new URL(endpoint.replaceAll("/+$", "") + "/api/tags").openConnection(); connection.setConnectTimeout(2500); connection.setReadTimeout(4000);
                JSONArray models = new JSONObject(new String(connection.getInputStream().readAllBytes(), StandardCharsets.UTF_8)).optJSONArray("models"); boolean found = false; List<String> names = new ArrayList<>();
                if (models != null) for (int i = 0; i < models.length(); i++) { String name = models.getJSONObject(i).optString("name", ""); names.add(name); if (name.equals(model)) found = true; }
                message = found ? "Connected · " + model : names.isEmpty() ? "Ollama responded, but no models were listed." : "Ollama is available. Models: " + String.join(", ", names);
                connection.disconnect();
            } catch (Exception error) { message = "Could not reach Ollama at this address. If using the laptop over USB, enable the IPA ADB Ollama link first."; }
            String result = message; runOnUiThread(() -> Toast.makeText(this, result, Toast.LENGTH_LONG).show());
        });
    }

    private void discoverOllamaModels(String endpoint, AutoCompleteTextView model) {
        String value = endpoint.isBlank() ? "http://127.0.0.1:11434" : endpoint;
        worker.execute(() -> {
            try {
                HttpURLConnection connection = (HttpURLConnection) new URL(value.replaceAll("/+$", "") + "/api/tags").openConnection(); connection.setConnectTimeout(3000); connection.setReadTimeout(8000);
                JSONArray models = new JSONObject(new String(connection.getInputStream().readAllBytes(), StandardCharsets.UTF_8)).optJSONArray("models"); List<String> names = new ArrayList<>();
                if (models != null) for (int i = 0; i < models.length(); i++) names.add(models.getJSONObject(i).optString("name", "")); connection.disconnect();
                runOnUiThread(() -> { model.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_dropdown_item_1line, names)); model.showDropDown(); toast(names.size() + " local models found."); });
            } catch (Exception error) { runOnUiThread(() -> toast("Could not reach Ollama. Check the address and start Ollama first.")); }
        });
    }

    private void openCamera() { openCamera(false); }

    private void chooseCamera() {
        new AlertDialog.Builder(this).setTitle("Choose a camera").setItems(new String[]{"Back camera", "Front camera"}, (dialog, which) -> openCamera(which == 1)).setNegativeButton("Cancel", null).show();
    }

    private void openCamera(boolean front) {
        try {
            File directory = new File(getFilesDir(), "camera"); if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Could not create private photo folder.");
            File image = File.createTempFile("ipa-", ".jpg", directory); pendingPhotoFile = image; pendingPhoto = FileProvider.getUriForFile(this, getPackageName() + ".files", image);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE); intent.putExtra(MediaStore.EXTRA_OUTPUT, pendingPhoto); intent.putExtra("android.intent.extras.CAMERA_FACING", front ? 1 : 0); intent.putExtra("android.intent.extras.LENS_FACING_FRONT", front); intent.setClipData(ClipData.newUri(getContentResolver(), "IPA camera photo", pendingPhoto)); intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION); startActivityForResult(intent, CAMERA_REQUEST);
        } catch (android.content.ActivityNotFoundException e) { if (pendingPhotoFile != null) pendingPhotoFile.delete(); toast("No camera app is available on this phone."); }
        catch (Exception e) { if (pendingPhotoFile != null) pendingPhotoFile.delete(); toast("Camera could not open. Check the phone's camera permission and try again."); }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == VOICE_REQUEST && resultCode == RESULT_OK && data != null) { ArrayList<String> spoken = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS); if (spoken != null && !spoken.isEmpty()) { showPage("Ask"); EditText input = findInput(); if (input != null) input.setText(spoken.get(0)); } }
        if (requestCode == CAMERA_REQUEST) {
            if (resultCode == RESULT_OK && pendingPhotoFile != null) {
                if (!pendingPhotoFile.isFile() || pendingPhotoFile.length() == 0) saveCameraThumbnail(data);
                if (pendingPhotoFile.isFile() && pendingPhotoFile.length() > 0) { preferences.edit().putString("lastPhoto", pendingPhotoFile.getAbsolutePath()).apply(); Toast.makeText(this, "Photo saved in IPA's private camera folder on this phone.", Toast.LENGTH_LONG).show(); showPage("Home"); }
                else { pendingPhotoFile.delete(); toast("Camera opened, but this camera app did not provide a photo. Try a different camera app."); }
            } else { if (pendingPhotoFile != null) pendingPhotoFile.delete(); toast(resultCode == RESULT_CANCELED ? "Camera closed without taking a photo." : "Camera could not save the photo. Allow camera access in Android settings and try again."); }
            pendingPhotoFile = null; pendingPhoto = null;
        }
    }

    private void saveCameraThumbnail(Intent data) {
        if (data == null || pendingPhotoFile == null || data.getExtras() == null) return;
        Object value = data.getExtras().get("data"); if (!(value instanceof Bitmap)) return;
        Bitmap thumbnail = (Bitmap) value;
        try (FileOutputStream output = new FileOutputStream(pendingPhotoFile)) { thumbnail.compress(Bitmap.CompressFormat.JPEG, 92, output); output.flush(); }
        catch (Exception ignored) { pendingPhotoFile.delete(); }
    }

    private EditText findInput() { for (int i = 0; i < content.getChildCount(); i++) if (content.getChildAt(i) instanceof LinearLayout) { LinearLayout row = (LinearLayout) content.getChildAt(i); for (int j = 0; j < row.getChildCount(); j++) if (row.getChildAt(j) instanceof EditText) return (EditText) row.getChildAt(j); } return null; }
    private String deviceSummary() {
        int level = getSystemService(BatteryManager.class).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
        String connection = "Offline"; ConnectivityManager cm = getSystemService(ConnectivityManager.class); if (cm != null && cm.getActiveNetwork() != null) { NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork()); if (caps != null) connection = caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ? "Wi-Fi connected" : caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ? "Mobile data connected" : "Network connected"; }
        SensorManager sm = getSystemService(SensorManager.class); int sensors = sm == null ? 0 : sm.getSensorList(Sensor.TYPE_ALL).size();
        Intent batteryIntent = registerReceiver(null, new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED)); String power = "power state unknown";
        if (batteryIntent != null) { int status = batteryIntent.getIntExtra(BatteryManager.EXTRA_STATUS, -1); power = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL ? "charging" : "on battery"; }
        String conservation = level >= 0 && level <= 20 ? " · Battery saver suggestion: avoid long local model jobs" : "";
        return android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL + " · Android " + android.os.Build.VERSION.RELEASE + "\nBattery " + (level < 0 ? "unknown" : level + "%") + " · " + power + " · " + connection + conservation + "\n" + sensors + " sensors reported by Android · IPA node runs locally";
    }

    private String analyzePhoto(File photo) {
        try {
            BitmapFactory.Options options = new BitmapFactory.Options(); options.inSampleSize = 8; Bitmap bitmap = BitmapFactory.decodeFile(photo.getAbsolutePath(), options);
            if (bitmap == null) return "The image is saved; local image analysis could not read it.";
            long sum = 0, square = 0; int count = bitmap.getWidth() * bitmap.getHeight();
            for (int y = 0; y < bitmap.getHeight(); y += 2) for (int x = 0; x < bitmap.getWidth(); x += 2) { int p = bitmap.getPixel(x, y); int l = (int)(0.2126 * Color.red(p) + 0.7152 * Color.green(p) + 0.0722 * Color.blue(p)); sum += l; square += (long) l * l; }
            bitmap.recycle(); double mean = (double) sum / Math.max(1, count / 4); double deviation = Math.sqrt(Math.max(0, (double) square / Math.max(1, count / 4) - mean * mean));
            String light = mean < 65 ? "Low average brightness. Add light or steady the phone." : mean > 215 ? "Bright image. Check for clipped highlights." : "Average brightness is within a moderate range.";
            String contrast = deviation < 35 ? "Low tonal contrast." : "Moderate or high tonal contrast.";
            return "Local pixel check only · " + light + " " + contrast + " No objects or text were identified.";
        } catch (Exception error) { return "The image is saved; local image analysis is unavailable."; }
    }

    private void addChat(LinearLayout transcript, String who, String value) {
        TextView line = body(who + "\n" + value, who.equals("IPA") ? MINT : TEXT); line.setPadding(dp(12), dp(10), dp(12), dp(10)); line.setBackground(background(SURFACE, 18)); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.bottomMargin = dp(8); transcript.addView(line, p);
        if (who.equals("IPA")) { avatar("Success"); Button speak = button("Speak answer"); speak.setOnClickListener(v -> { if (textToSpeech == null) toast("Speech output is not ready."); else textToSpeech.speak(value, TextToSpeech.QUEUE_FLUSH, null, "ipa-answer"); }); transcript.addView(speak, match()); }
    }
    private void title(String value, String subtitle) {
        TextView heading = body(value, TEXT); heading.setTextSize(29); heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD); content.addView(heading);
        TextView sub = body(subtitle, MUTED); sub.setTextSize(14); sub.setPadding(0, dp(3), 0, dp(18)); content.addView(sub);
        if ("Home".equals(value) || "IPA".equals(value) || "Ask IPA".equals(value)) {
            LinearLayout identity = new LinearLayout(this); identity.setGravity(Gravity.CENTER_VERTICAL); identity.setPadding(dp(10), dp(9), dp(14), dp(9)); identity.setBackground(background(SURFACE, 20)); identity.setElevation(dp(5));
            ImageView portrait = new ImageView(this); portrait.setTag("ipa-avatar-image"); portrait.setImageResource(R.drawable.ipa_avatar); portrait.setScaleType(ImageView.ScaleType.CENTER_CROP); portrait.setBackground(background(Color.BLACK, 16)); portrait.setClipToOutline(true);
            LinearLayout.LayoutParams imageParams = new LinearLayout.LayoutParams(dp(66), dp(66)); imageParams.rightMargin = dp(12); identity.addView(portrait, imageParams);
            TextView status = body("IPA · Idle", MINT); status.setTag("ipa-avatar-state"); status.setTypeface(Typeface.DEFAULT, Typeface.BOLD); status.setTextSize(15); identity.addView(status);
            content.addView(identity, match());
        }
    }
    private void card(String heading, String detail) { LinearLayout card = new LinearLayout(this); card.setOrientation(LinearLayout.VERTICAL); card.setPadding(dp(16), dp(15), dp(16), dp(15)); card.setBackground(background(SURFACE, 20)); card.setElevation(dp(2)); TextView h = body(heading, MINT); h.setTypeface(Typeface.DEFAULT, Typeface.BOLD); card.addView(h); TextView d = body(detail, TEXT); d.setTextSize(14); d.setPadding(0, dp(7), 0, 0); card.addView(d); LinearLayout.LayoutParams p = match(); p.bottomMargin = dp(12); content.addView(card, p); }
    private EditText field(String hint) { EditText input = new EditText(this); input.setHint(hint); input.setTextColor(TEXT); input.setHintTextColor(MUTED); input.setSingleLine(true); input.setBackground(background(SURFACE, 14)); input.setPadding(dp(13), dp(10), dp(13), dp(10)); return input; }
    private Button button(String label) { Button b = new Button(this); b.setText(label); b.setTextColor(BG); b.setAllCaps(false); b.setTypeface(Typeface.DEFAULT, Typeface.BOLD); b.setBackground(background(MINT, 14)); b.setPadding(dp(12), dp(7), dp(12), dp(7)); return b; }
    private TextView body(String text, int color) { TextView v = new TextView(this); v.setText(text); v.setTextColor(color); v.setTextSize(15); return v; }
    private GradientDrawable background(int color, int radius) { GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.argb(218, Color.red(color), Color.green(color), Color.blue(color)), Color.argb(190, Color.red(color), Color.green(color), Color.blue(color))}); d.setCornerRadius(dp(radius)); d.setStroke(dp(1), Color.argb(90, Color.red(MINT), Color.green(MINT), Color.blue(MINT))); return d; }
    private void applyTheme(String theme) { if ("arctic".equals(theme)) { BG = Color.rgb(222, 233, 242); SURFACE = Color.rgb(244, 248, 252); MINT = Color.rgb(20, 115, 94); TEXT = Color.rgb(23, 42, 55); MUTED = Color.rgb(75, 98, 112); } else if ("graphite".equals(theme)) { BG = Color.rgb(27, 29, 34); SURFACE = Color.rgb(43, 46, 53); MINT = Color.rgb(143, 209, 184); TEXT = Color.rgb(237, 242, 239); MUTED = Color.rgb(168, 180, 174); } else if ("amoled".equals(theme)) { BG = Color.BLACK; SURFACE = Color.rgb(12, 14, 14); MINT = Color.rgb(130, 220, 184); TEXT = Color.WHITE; MUTED = Color.rgb(175, 190, 182); } else { BG = Color.rgb(15, 30, 25); SURFACE = Color.rgb(27, 47, 39); MINT = Color.rgb(161, 211, 174); TEXT = Color.rgb(237, 244, 237); MUTED = Color.rgb(177, 194, 181); } if (root != null) { root.setBackgroundColor(BG); getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG); } }
    private LinearLayout.LayoutParams match() { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.bottomMargin = dp(10); return p; }
    private int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }
    private void toast(String message) { Toast.makeText(this, message, Toast.LENGTH_SHORT).show(); }
    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) { super.onRequestPermissionsResult(requestCode, permissions, grantResults); if (requestCode == CONTINUOUS_VOICE_PERMISSION) { if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) beginContinuousVoice(); else toast("Microphone permission was not granted."); } if (requestCode == BLUETOOTH_PERMISSION) { if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) showPairedBluetooth(); else toast("Bluetooth permission was not granted."); } if (requestCode == 45 && pendingWebPermission != null) { boolean granted = true; for (String permission : permissions) if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) granted = false; PermissionRequest request = pendingWebPermission; pendingWebPermission = null; if (granted) request.grant(request.getResources()); else request.deny(); } }
    @Override public void onBackPressed() { if ("Workspace".equals(currentPage) && workspaceView != null && workspaceView.canGoBack()) { workspaceView.goBack(); return; } if (!"Home".equals(currentPage)) showPage("Home"); else super.onBackPressed(); }
    @Override protected void onDestroy() { super.onDestroy(); worker.shutdownNow(); if (store != null) store.close(); if (textToSpeech != null) { textToSpeech.stop(); textToSpeech.shutdown(); } }
}
