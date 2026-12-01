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
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.graphics.pdf.PdfDocument;
import android.os.CountDownTimer;
import android.graphics.drawable.GradientDrawable;
import android.graphics.Rect;
import android.graphics.RectF;
import android.animation.ValueAnimator;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.ConsumerIrManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.text.Editable;
import android.text.TextWatcher;
import java.util.Collections;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Bundle;
import android.provider.MediaStore;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.provider.ContactsContract;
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
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.BufferedReader;
import java.io.OutputStreamWriter;
import java.text.SimpleDateFormat;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.ArrayList;
import java.util.Calendar;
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
    private static final int PERMISSION_SCREEN_REQUEST = 46;
    private static final int VOICE_PERMISSION = 47;
    private static final int NOTIFICATION_PERMISSION = 48;
    private static final int EXPORT_REQUEST = 49;
    private static final int IMPORT_REQUEST = 50;
    private static final int CONTACT_PICK_REQUEST = 51;
    // Batch 4: monthly PDF report, voice note, emergency contact pick.
    private static final int PDF_REQUEST = 52;
    private static final int VOICE_NOTE_REQUEST = 53;
    private static final int EMERGENCY_PICK_REQUEST = 54;
    private static final int PHOTO_MEMORY_REQUEST = 55;
    private static final int RECEIPT_PICK_REQUEST = 56;
    private static final int GGUF_PICK_REQUEST = 57;
    private static final int FAMILY_PICK_REQUEST = 58;
    private static final String ACTION_TALK_TO_IPA = "com.ianmorgan.ipa.TALK";
    private int screenAccent = 0;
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
    private String currentTheme = "forest";
    private NyumbaniBackgroundView nyumbaniBackgroundView;
    private ValueAnimator nyumbaniWaveAnimator;
    private Uri pendingPhoto;
    private File pendingPhotoFile;
    private TextToSpeech textToSpeech;
    private boolean ttsReady = false;
    private SpeechRecognizer continuousRecognizer;
    private boolean continuousListening = false;
    private boolean continuousProcessing = false;
    private Button continuousButton;
    private ArrayList<String> transcriptLines = new ArrayList<>();
    private Button askSendButton;
    private CheckBox cloudConsent;
    private LinearLayout pickerResults;
    private TextView pickerStatus;
    private String pickerProvider = "";
    private String pickerEndpoint = "";
    private String pickerModel = "";
    private TextView modelStatus;
    private TextView homeModelStatus;
    private LinearLayout homeSearchResults;
    private Spinner moneyCategorySpinner;
    private boolean torchOn = false;
    private boolean inSettingsSection = false;
    private TextView modelKeyLabel;
    private EditText modelApiKeyField;
    private WebView workspaceView;
    private TextView networkStatus;
    // Batch 4: study timer (item 31). The timer keeps running if Ian leaves
    // the Life screen; when it ends it pops a reminder like a task reminder.
    private CountDownTimer studyTimer;
    private TextView studyTimerView;
    // Phase 3: IPA permission levels for this phone, mirroring the laptop
    // src/core/device-permission-model.js. Default is view-only. A level is only
    // raised by Ian's explicit tap, recorded with a timestamp; revoke() blocks
    // everything instantly. Android permissions are a separate layer: both
    // layers must say yes before an ability works.
    private static final String[] IPA_LEVELS = {"view-only", "interactive", "apps", "files", "device-management", "maximum-authorized"};
    // Plain names for the IPA levels, shown in the app. The keys above
    // (view-only, interactive, ...) stay as the saved values.
    private static final String[] IPA_LEVEL_NAMES = {"See only", "See + voice and camera", "See + apps", "See + files you pick", "See + your devices", "Everything you allow"};
    private static final String[] IPA_LEVEL_TEXT = {
        "See only — battery, network and model status.",
        "See only, plus voice and camera status.",
        "See only, plus which apps are running.",
        "See only, plus files you pick.",
        "See only, plus files you pick, plus connecting and managing your own devices.",
        "Everything above, plus entertainment, news and notes you approve."};
    private static final String[][] IPA_LEVEL_CAPS = {
        {"status.read", "device.info.read", "device.capabilities.read"},
        {"status.read", "device.info.read", "device.capabilities.read", "vision.status.read"},
        {"status.read", "device.info.read", "device.capabilities.read", "vision.status.read", "game.status.read"},
        {"status.read", "device.info.read", "device.capabilities.read", "system.inspect", "media.read"},
        {"status.read", "device.info.read", "device.capabilities.read", "system.inspect", "media.read", "device.mesh.read", "device.mesh.write"},
        {"status.read", "device.info.read", "device.capabilities.read", "system.inspect", "media.read", "device.mesh.read", "device.mesh.write", "entertainment.read", "news.read", "knowledge.graph.read", "knowledge.graph.write"}};
    private PermissionRequest pendingWebPermission;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG);
        store = new LocalStore(this); preferences = getSharedPreferences("ipa", MODE_PRIVATE);
        applyTheme(resolveTheme());
        textToSpeech = new TextToSpeech(this, status -> { if (status == TextToSpeech.SUCCESS && textToSpeech != null) { int language = textToSpeech.setLanguage(Locale.getDefault()); ttsReady = language != TextToSpeech.LANG_MISSING_DATA && language != TextToSpeech.LANG_NOT_SUPPORTED; } else ttsReady = false; });
        root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(BG);
        content = new LinearLayout(this); content.setOrientation(LinearLayout.VERTICAL); content.setPadding(dp(isNarrowScreen() ? 16 : 20), dp(16), dp(isNarrowScreen() ? 16 : 20), dp(18));
        pageScroll = new ScrollView(this); pageScroll.setFillViewport(true); pageScroll.addView(content); pageScroll.setOnScrollChangeListener((View v, int x, int y, int oldX, int oldY) -> revealVisibleChildren()); // Kenya touch on every theme (not only Nyumbani): a thin black-red-green
        // strip at the very top of the screen.
        LinearLayout kenyaStrip = new LinearLayout(this); kenyaStrip.setOrientation(LinearLayout.HORIZONTAL);
        // Kenya flag strip: black / thin white / red / thin white / green,
        // like the real flag's white fimbriation — the white bands are
        // SMALL compared with the black, red and green bands.
        int[] kenyaColours = {Color.BLACK, Color.WHITE, Color.rgb(187, 10, 19), Color.WHITE, Color.rgb(0, 102, 51)};
        float[] kenyaWeights = {6f, 1f, 6f, 1f, 6f};
        for (int i = 0; i < kenyaColours.length; i++) { View seg = new View(this); seg.setBackgroundColor(kenyaColours[i]); kenyaStrip.addView(seg, new LinearLayout.LayoutParams(0, dp(4), kenyaWeights[i])); }
        root.addView(kenyaStrip, new LinearLayout.LayoutParams(-1, dp(4)));
        root.addView(pageScroll, new LinearLayout.LayoutParams(-1, 0, 1));
        root.addView(navigation()); setContentView(root); updateBackgroundOverlay();
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> { Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()); view.setPadding(0, bars.top, 0, bars.bottom); return insets; });
        ViewCompat.requestApplyInsets(root); if (saved != null) { ArrayList<String> restored = saved.getStringArrayList("transcript"); if (restored != null) transcriptLines = restored; } if (transcriptLines.isEmpty()) transcriptLines.addAll(IpaBatch4.loadChatHistory(store)); showPage("Home"); handleVoiceShortcutIntent(); handleSharedIntent(getIntent());
    }

    // Home-screen shortcut "Talk to IPA" (see res/xml/shortcuts.xml). It opens
    // Ask and starts listening. It is not a wake word: nothing listens until
    // Ian taps the shortcut, and the mic permission + IPA level still apply.
    private void handleVoiceShortcutIntent() {
        Intent intent = getIntent();
        if (intent != null && ACTION_TALK_TO_IPA.equals(intent.getAction())) { setIntent(new Intent(Intent.ACTION_MAIN)); showPage("Ask"); toggleContinuousVoice(); }
    }

    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); handleVoiceShortcutIntent(); handleSharedIntent(intent); }

    // Home "Start listening": open Ask and start continuous voice in one tap.
    private void startListeningFromHome() { showPage("Ask"); toggleContinuousVoice(); }

    private View navigation() {
        navigationBar = new LinearLayout(this); navigationBar.setGravity(Gravity.CENTER); navigationBar.setPadding(dp(5), dp(5), dp(5), dp(5)); navigationBar.setBackground(background(SURFACE, 22)); navigationBar.setElevation(dp(9));
        addNavigationItem("Home", R.drawable.nav_home);
        addNavigationItem("Ask", R.drawable.nav_ask);
        addNavigationItem("Settings", R.drawable.nav_more);
        return navigationBar;
    }

    // Theme photo for the current theme (Option B: small real-photo imagery).
    // Every theme photo is verified in res/drawable-nodpi; 0 = none, so the
    // caller falls back to the theme colour. Never reference a drawable
    // that has not been verified to exist.
    private int themePhotoRes() {
        if ("forest".equals(currentTheme)) return R.drawable.theme_forest;
        if ("arctic".equals(currentTheme)) return R.drawable.theme_arctic;
        if ("graphite".equals(currentTheme)) return R.drawable.theme_graphite;
        if ("nyumbani".equals(currentTheme)) return R.drawable.nyumbani_savannah;
        if ("mombasa".equals(currentTheme)) return R.drawable.theme_mombasa;
        if ("nairobi".equals(currentTheme)) return R.drawable.theme_nairobi;
        if ("maasai".equals(currentTheme)) return R.drawable.theme_maasai;
        if ("coffee".equals(currentTheme)) return R.drawable.theme_coffee;
        if ("galaxy".equals(currentTheme)) return R.drawable.theme_galaxy;
        if ("greengold".equals(currentTheme)) return R.drawable.theme_greengold;
        if ("lakesunset".equals(currentTheme)) return R.drawable.theme_lakesunset;
        return 0;
    }

    private ImageView photoThumb(int sizeDp) {
        ImageView thumb = new ImageView(this);
        int res = themePhotoRes();
        if (res != 0) { thumb.setImageResource(res); thumb.setScaleType(ImageView.ScaleType.CENTER_CROP); }
        else thumb.setBackgroundColor(MINT);
        thumb.setClipToOutline(true);
        return thumb;
    }

    private void addNavigationItem(String label, int icon) {
        LinearLayout item = new LinearLayout(this); item.setOrientation(LinearLayout.VERTICAL); item.setGravity(Gravity.CENTER); item.setPadding(dp(isNarrowScreen() ? 1 : 3), dp(7), dp(isNarrowScreen() ? 1 : 3), dp(6)); item.setTag(label);
        int photoRes = themePhotoRes();
        if (photoRes != 0) { ImageView thumb = photoThumb(26); LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(dp(26), dp(26)); tp.bottomMargin = dp(2); item.addView(thumb, tp); }
        ImageView image = new ImageView(this); image.setImageResource(icon); image.setImageTintList(ColorStateList.valueOf(MUTED));
        int iconSize = dp(isNarrowScreen() ? 19 : 21); LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(iconSize, iconSize); iconParams.bottomMargin = dp(3); item.addView(image, iconParams);
        TextView text = body(label, MUTED); text.setTextSize(isNarrowScreen() ? 9 : 10); text.setGravity(Gravity.CENTER); text.setSingleLine(true); text.setEllipsize(android.text.TextUtils.TruncateAt.END); text.setMaxLines(1); item.addView(text);
        item.setTag(label); item.setOnClickListener(v -> showPage(label));
        navigationBar.addView(item, new LinearLayout.LayoutParams(0, -2, 1));
    }

    // Simple / Advanced mode, saved on this phone. Simple is the default:
    // only Ask, Memory, Tasks and Home. Advanced shows everything else too
    // (Connect devices, model details, tests, permission levels). Advanced
    // features are hidden in Simple mode, never deleted.
    private boolean isSimpleMode() { return preferences.getBoolean("simpleMode", true); }
    // Big text mode: one toggle in Settings makes text bigger across the
    // whole app. Saved on this phone, off by default.
    private boolean isBigText() { return preferences.getBoolean("bigText", false); }

    private void rebuildNavigation() {
        if (root == null || navigationBar == null) return;
        root.removeView(navigationBar); navigationBar = null;
        root.addView(navigation());
    }

    private void addSectionHeading(String text) {
        LinearLayout row = new LinearLayout(this); row.setOrientation(LinearLayout.HORIZONTAL); row.setGravity(Gravity.CENTER_VERTICAL); row.setPadding(0, dp(10), 0, dp(6));
        if (themePhotoRes() != 0) { ImageView thumb = photoThumb(28); LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(dp(28), dp(28)); tp.rightMargin = dp(8); row.addView(thumb, tp); }
        TextView heading = body(text, MINT); heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD); heading.setTextSize(18); heading.setTag("section-heading"); row.addView(heading);
        content.addView(row);
    }

    // Settings collapsible sections: headings added with
    // addSectionHeading() become tap-to-collapse headers. Everything
    // built before the first heading stays as it is.
    private TextView findSectionHeading(View child) {
        if (child instanceof TextView && "section-heading".equals(child.getTag())) return (TextView) child;
        if (child instanceof LinearLayout) { LinearLayout row = (LinearLayout) child; for (int i = 0; i < row.getChildCount(); i++) if (row.getChildAt(i) instanceof TextView && "section-heading".equals(row.getChildAt(i).getTag())) return (TextView) row.getChildAt(i); }
        return null;
    }

    private void makeSectionsCollapsible() {
        ArrayList<View> children = new ArrayList<>();
        for (int i = 0; i < content.getChildCount(); i++) children.add(content.getChildAt(i));
        content.removeAllViews();
        LinearLayout currentBody = null;
        for (View child : children) {
            TextView heading = findSectionHeading(child);
            if (heading != null) {
                final String headingText = heading.getText().toString();
                final LinearLayout body = new LinearLayout(this); body.setOrientation(LinearLayout.VERTICAL);
                final Button header = button(headingText + "  \u25be");
                header.setOnClickListener(v -> { boolean show = body.getVisibility() != View.VISIBLE; body.setVisibility(show ? View.VISIBLE : View.GONE); header.setText(headingText + (show ? "  \u25be" : "  \u25b8")); });
                content.addView(header, match());
                content.addView(body, match());
                currentBody = body;
                continue;
            }
            if (currentBody != null) currentBody.addView(child); else content.addView(child);
        }
    }

    // Refresh whatever screen is showing now (used by the Settings sections,
    // so a toggle reloads Settings instead of jumping to a separate screen).
    private void refreshCurrent() { showPage(currentPage); }

    private String ipaLevelName(String level) {
        for (int i = 0; i < IPA_LEVELS.length; i++) if (IPA_LEVELS[i].equals(level)) return IPA_LEVEL_NAMES[i];
        return IPA_LEVEL_NAMES[0];
    }

    private void updateNavigationSelection(String page) {
        if (navigationBar == null) return;
        for (int i = 0; i < navigationBar.getChildCount(); i++) {
            View child = navigationBar.getChildAt(i); String label = String.valueOf(child.getTag()); boolean selected = label.equals(page);
            if (child instanceof LinearLayout) {
                LinearLayout item = (LinearLayout) child;
                // Ask sits in the centre, bigger and gold like the beaver
                // button, so it is easy to find and tap. It stays gold
                // whether it is selected or not.
                if ("Ask".equals(label)) {
                    item.setBackground(background(Color.rgb(242, 189, 91), 26));
                    for (int j = 0; j < item.getChildCount(); j++) {
                        View part = item.getChildAt(j);
                        if (part instanceof ImageView) { ((ImageView) part).setImageTintList(ColorStateList.valueOf(BG)); android.view.ViewGroup.LayoutParams ip = part.getLayoutParams(); ip.width = dp(isNarrowScreen() ? 26 : 28); ip.height = dp(isNarrowScreen() ? 26 : 28); part.setLayoutParams(ip); }
                        if (part instanceof TextView) ((TextView) part).setTextColor(BG);
                    }
                    continue;
                }
                item.setBackground(selected ? background(Color.argb(48, Color.red(MINT), Color.green(MINT), Color.blue(MINT)), 16) : null);
                for (int j = 0; j < item.getChildCount(); j++) {
                    View part = item.getChildAt(j);
                    if (part instanceof ImageView) ((ImageView) part).setImageTintList(ColorStateList.valueOf(selected ? MINT : MUTED));
                    if (part instanceof TextView) ((TextView) part).setTextColor(selected ? MINT : MUTED);
                }
            }
        }
    }

    private void showPage(String page) {
        if ("Workspace".equals(page)) { showWorkspace(); return; }
        // Simple mode hides the Advanced screens. They still exist — switch
        // Advanced on in Settings to see them.
        if (isSimpleMode() && ("Devices".equals(page) || "Network".equals(page) || "Permissions".equals(page) || "Test".equals(page) || "Models".equals(page) || "Voice".equals(page))) {
            toast("That is in Advanced mode. Turn Advanced on in Settings to see it.");
            page = "Settings";
        }
        // Batch 4 (item 35): Guest mode hides Memory, Tasks and My life
        // from anyone else holding the phone.
        if (IpaBatch4.isGuestMode(preferences) && ("Memory".equals(page) || "Tasks".equals(page) || "Life".equals(page))) { toast("Guest mode is on. Memory and Tasks are hidden — turn Guest mode off in Settings to see them."); page = "Home"; }
        // Continuous voice belongs to the Ask screen. Leaving Ask stops it, so
        // the mic never keeps listening on another screen.
        if (!"Ask".equals(page) && continuousListening) stopContinuousVoice();
        if (workspaceView != null) workspaceView.setVisibility(View.GONE);
        pageScroll.setVisibility(View.VISIBLE);
        currentPage = page; content.removeAllViews();
        // A different accent colour for each main screen, so you know where
        // you are by colour alone. Other screens use the theme colour.
        if ("Ask".equals(page)) screenAccent = Color.rgb(255, 183, 77);
        else if ("Memory".equals(page)) screenAccent = Color.rgb(116, 215, 180);
        else if ("Tasks".equals(page)) screenAccent = Color.rgb(242, 166, 91);
        else screenAccent = 0;
        updateNavigationSelection(page);
        pageScroll.scrollTo(0, 0);
        boolean reduceMotion = android.provider.Settings.Global.getFloat(getContentResolver(), android.provider.Settings.Global.TRANSITION_ANIMATION_SCALE, 1f) == 0f;
        if (!reduceMotion) { content.setAlpha(0.86f); content.setRotationX(2.2f); content.setCameraDistance(dp(1200)); }
        switch (page) {
            case "Ask": showAsk(); break;
            case "Memory": showMemory(); break;
            case "Tasks": showTasks(); break;
            case "Network": showNetwork(); break;
            case "Permissions": showPermissions(); break;
            case "Test": showHardwareTests(); break;
            case "History": showHistory(); break;
            case "Voice": showVoice(); break;
            case "Models": showModelPicker(); break;
            case "Life": showLife(); break;
            case "Remote": showRemote(); break;
            case "Settings": showSettings(); break;
            default: showHome(); break;
        }
        if (!reduceMotion) content.animate().alpha(1f).rotationX(0f).setDuration(300).start(); else { content.setAlpha(1f); content.setRotationX(0f); }
        content.post(this::revealVisibleChildren);
    }

    // Workspace is the phone's own workspace first. The laptop is only an
    // option: if the workspace link is on AND the laptop answers, the laptop
    // WebView opens. Otherwise — link off, laptop off, no network — the phone
    // shows its own workspace (Ask, Memory, Tasks, history, device status)
    // with no dead end and no "start IPA on the laptop" screen.
    private void showWorkspace() {
        if (continuousListening) stopContinuousVoice();
        currentPage = "Workspace"; updateNavigationSelection(currentPage);
        if (workspaceView != null) workspaceView.setVisibility(View.GONE);
        String saved = preferences.getString("laptopAddress", "").trim().replaceAll("/+$", "");
        if (!preferences.getBoolean("linkWorkspaceOn", false) || saved.isBlank()) {
            showPhoneWorkspace(false, "");
            return;
        }
        // Link is on: check the laptop answers before opening its WebView.
        // A short "Checking…" page is shown while the probe runs, so the tab
        // never sits on a blank or error-only screen.
        pageScroll.setVisibility(View.VISIBLE); content.removeAllViews();
        title("Workspace", "Checking the laptop workspace…");
        card("Please wait", "IPA is checking if the laptop answers. Your workspace on this phone is ready either way.");
        probeLaptopWorkspace(
            () -> runOnUiThread(this::showLaptopWorkspace),
            () -> runOnUiThread(() -> showPhoneWorkspace(true, saved)));
    }

    // The phone's own workspace. Works with the laptop off, no ADB tunnel,
    // no network. Built from the same on-phone pieces as Home / Ask / Memory /
    // Tasks / History — nothing here needs the laptop.
    private void showPhoneWorkspace(boolean laptopTried, String laptopAddress) {
        if (workspaceView != null) workspaceView.setVisibility(View.GONE);
        pageScroll.setVisibility(View.VISIBLE);
        currentPage = "Workspace"; updateNavigationSelection(currentPage);
        content.removeAllViews();
        title("Workspace", "Your workspace on this phone");
        avatar("Idle");
        if (laptopTried) {
            card("Laptop workspace is not reachable right now", "This is your workspace on this phone. Everything below works without the laptop.");
            Button retry = button("Try laptop again"); retry.setOnClickListener(v -> showWorkspace()); content.addView(retry, match());
        } else {
            card("This phone's workspace", "This works without the laptop. Your memory, tasks and history live on this phone.");
        }
        int memoryCount = store.list("memory").size(); int taskCount = store.list("task").size();
        card("My workspace on this phone", memoryCount + " saved memories · " + taskCount + " tasks.");
        LinearLayout askRow = pairRow(); Button ask = button("Ask IPA"); ask.setOnClickListener(v -> showPage("Ask")); Button listen = button("Start listening"); listen.setOnClickListener(v -> startListeningFromHome());
        addToPairRow(askRow, ask, listen); content.addView(askRow, match());
        LinearLayout workRow = pairRow(); Button openMemory = button("Open Memory"); openMemory.setOnClickListener(v -> showPage("Memory")); Button openTasks = button("Open Tasks"); openTasks.setOnClickListener(v -> showPage("Tasks"));
        addToPairRow(workRow, openMemory, openTasks); content.addView(workRow, match());
        // A quick look at what's saved, without leaving the workspace.
        List<String> memories = store.list("memory");
        if (!memories.isEmpty()) { StringBuilder recent = new StringBuilder(); for (int i = 0; i < Math.min(memories.size(), 3); i++) { String[] parts = memories.get(i).split("\\|", 4); if (i > 0) recent.append("\n"); recent.append("· ").append(parts.length > 1 ? parts[1] : "Memory"); } card("Recent memories", recent.toString()); }
        List<String> tasks = store.list("task");
        if (!tasks.isEmpty()) { StringBuilder open = new StringBuilder(); int shown = 0; for (String record : tasks) { String[] parts = record.split("\\|", 4); boolean done = parts.length > 3 && "1".equals(parts[3]); if (done) continue; if (shown > 0) open.append("\n"); open.append("· ").append(parts.length > 1 ? parts[1] : "Task"); if (++shown >= 3) break; } if (shown > 0) card("Open tasks", open.toString()); }
        List<String> history = store.list("history");
        if (!history.isEmpty()) { String[] parts = history.get(history.size() - 1).split("\\|", 4); card("Last thing", (parts.length > 1 ? parts[1] : "Action") + (parts.length > 2 ? ": " + parts[2] : "")); }
        Button historyButton = button("See recent actions"); historyButton.setOnClickListener(v -> showPage("History")); content.addView(historyButton, match());
        card("This device", deviceSummary());
        Button network = button("Connect devices & network"); network.setOnClickListener(v -> showPage("Network")); content.addView(network, match());
        content.setAlpha(1f); content.setRotationX(0f);
        content.post(this::revealVisibleChildren);
    }

    // One quick probe of the linked laptop (same 3s/5s check as "Check the
    // laptop link"). Runs off the UI thread; onOk/onFail run on the worker
    // thread, so callers must post back to the UI thread.
    private void probeLaptopWorkspace(Runnable onOk, Runnable onFail) {
        String address = preferences.getString("laptopAddress", "").trim().replaceAll("/+$", "");
        if (address.isBlank() || !preferences.getBoolean("linkWorkspaceOn", false)) { onFail.run(); return; }
        worker.execute(() -> {
            try { HttpURLConnection connection = (HttpURLConnection) new URL(address + "/").openConnection(); connection.setConnectTimeout(3000); connection.setReadTimeout(5000); int code = connection.getResponseCode(); connection.disconnect(); if (code >= 200 && code < 400) { onOk.run(); return; } }
            catch (Exception ignored) { }
            onFail.run();
        });
    }

    // The linked laptop workspace (WebView), unchanged from before except:
    // a load error now falls back to the phone's own workspace instead of a
    // dead-end "laptop is not connected" page.
    private void showLaptopWorkspace() {
        currentPage = "Workspace"; updateNavigationSelection(currentPage); pageScroll.setVisibility(View.GONE);
        if (workspaceView == null) {
            workspaceView = new WebView(this);
            WebSettings settings = workspaceView.getSettings(); settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true); settings.setAllowFileAccess(false); settings.setAllowContentAccess(false); settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); settings.setSupportZoom(false);
            workspaceView.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) { android.net.Uri uri = request.getUrl(); if ("http".equals(uri.getScheme()) && isWorkspaceHost(uri.getHost())) return false; if ("https".equals(uri.getScheme())) { try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { } return true; } return true; }
                @Override public void onReceivedError(WebView view, android.webkit.WebResourceRequest request, android.webkit.WebResourceError error) { if (request.isForMainFrame()) runOnUiThread(() -> showPhoneWorkspace(true, preferences.getString("laptopAddress", ""))); }
            });
            workspaceView.setWebChromeClient(new WebChromeClient() {
                @Override public void onPermissionRequest(PermissionRequest request) { runOnUiThread(() -> grantWebPermissionIfAllowed(request)); }
                @Override public void onPermissionRequestCanceled(PermissionRequest request) { if (pendingWebPermission == request) pendingWebPermission = null; }
            });
            workspaceView.setBackgroundColor(BG); root.addView(workspaceView, 0, new LinearLayout.LayoutParams(-1, 0, 1));
        }
        workspaceView.setVisibility(View.VISIBLE);
        if (workspaceView.getUrl() == null || !workspaceView.getUrl().startsWith(workspaceBaseUrl())) workspaceView.loadUrl(workspaceBaseUrl() + "/"); else workspaceView.reload();
    }

    private void grantWebPermissionIfAllowed(PermissionRequest request) {
        android.net.Uri origin = request.getOrigin();
        if (origin == null || !"http".equals(origin.getScheme()) || !isWorkspaceHost(origin.getHost()) || origin.getPort() != workspacePort()) { request.deny(); return; }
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
        title("IPA", "Your private assistant on this phone");
        // One most important thing today: the next class wins when there
        // is one, otherwise the first open task / latest memory.
        String nextClass = IpaIdeas.nextClass(preferences);
        String focus = nextClass != null ? nextClass : IpaBatch2.todaysFocus(store.list("task"), store.list("memory"));
        card(IpaBatch2.greeting(), focus);
        // Model status, daily briefing and habit suggestion in ONE card.
        StringBuilder glance = new StringBuilder();
        glance.append(IpaBatch2.briefingText(store.list("task"), store.list("memory"), store.list("history")));
        glance.append("\n").append(modelDotText());
        String suggested = IpaBatch4.suggestProvider(preferences, preferences.getString("provider", "ollama"));
        if (suggested != null) glance.append("\nOften used now: ").append(IpaBatch4.providerLabel(suggested)).append(" — change it in Settings \u2192 Model.");
        card("Today at a glance", glance.toString());
        if (suggested != null) { Button useSuggested = button("Use " + IpaBatch4.providerLabel(suggested)); useSuggested.setOnClickListener(v -> { preferences.edit().putString("provider", suggested).apply(); toast("Model changed to " + IpaBatch4.providerLabel(suggested) + "."); showPage("Home"); }); content.addView(useSuggested, match()); }
        // Home search: everything, live as Ian types.
        EditText homeSearch = field("Search everything — memories, tasks, models, settings\u2026");
        homeSearch.setSingleLine(true);
        content.addView(homeSearch, match());
        homeSearchResults = new LinearLayout(this); homeSearchResults.setOrientation(LinearLayout.VERTICAL); content.addView(homeSearchResults, match());
        homeSearch.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) { }
            public void onTextChanged(CharSequence s, int start, int before, int count) { doHomeSearch(s.toString()); }
            public void afterTextChanged(Editable s) { }
        });
        // Big gold Talk to IPA button.
        Button talk = button("Talk to IPA"); talk.setTextSize(isNarrowScreen() ? 19 : 21); talk.setPadding(dp(12), dp(16), dp(12), dp(16)); talk.setOnClickListener(v -> startListeningFromHome()); content.addView(talk, match());
        int memoryCount = store.list("memory").size(); int taskCount = store.list("task").size();
        TextView counts = body(memoryCount + " saved memories   \u00b7   " + taskCount + " tasks", MUTED); content.addView(counts);
        card("Find more", "Workspace, Memory, Tasks, History and My life are in the search above — or open them from Settings. Quick actions (Remember this, Remind me, Call or text) are on a long press of my face above.");
        homeModelStatus = body("Model: checking\u2026", MUTED); content.addView(homeModelStatus, match()); refreshHomeModelStatus();
    }

    // Home search (item 3): memories, tasks, history, models, features
    // and settings — live as Ian types, results sorted alphabetically,
    // matching the typed letters. Tapping a result opens it.
    private void doHomeSearch(String query) {
        if (homeSearchResults == null) return;
        homeSearchResults.removeAllViews();
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        if (needle.isEmpty()) return;
        ArrayList<String[]> results = new ArrayList<>(); // label, kind, target
        for (String record : store.list("memory")) { String[] parts = record.split("\\|", 4); String label = parts.length > 1 ? parts[1] : "Memory"; if (label.toLowerCase(Locale.ROOT).contains(needle) || (parts.length > 2 && parts[2].toLowerCase(Locale.ROOT).contains(needle))) results.add(new String[]{label, "Memory", "Memory"}); }
        for (String record : store.listTasks()) { String[] parts = record.split("\\|", 5); String label = parts.length > 1 ? parts[1] : "Task"; if (label.toLowerCase(Locale.ROOT).contains(needle)) results.add(new String[]{label, "Task", "Tasks"}); }
        for (String record : store.list("history")) { String[] parts = record.split("\\|", 4); String label = parts.length > 1 ? parts[1] : "History"; if (label.toLowerCase(Locale.ROOT).contains(needle) || (parts.length > 2 && parts[2].toLowerCase(Locale.ROOT).contains(needle))) results.add(new String[]{label, "History", "History"}); }
        String savedModel = preferences.getString("model", "qwen3:4b");
        for (String[] model : new String[][]{{"Ollama (on this phone or laptop)", "Model", "Models"}, {"OpenAI (online)", "Model", "Models"}, {"Google Gemini (online)", "Model", "Models"}, {"OpenRouter (online)", "Model", "Models"}, {"DeepSeek (online)", "Model", "Models"}, {"Run directly on this phone (GGUF)", "Model", "Models"}, {savedModel, "Model in use", "Models"}}) if (model[0].toLowerCase(Locale.ROOT).contains(needle)) results.add(model);
        for (String[] feature : new String[][]{{"Home", "Page", "Home"}, {"Ask IPA", "Page", "Ask"}, {"Memory", "Page", "Memory"}, {"Tasks", "Page", "Tasks"}, {"My life", "Page", "Life"}, {"Workspace", "Page", "Workspace"}, {"Recent actions", "Page", "History"}, {"Settings", "Page", "Settings"}, {"Choose a model", "Page", "Models"}, {"Voice settings", "Page", "Voice"}, {"Connect devices", "Page", "Settings"}, {"Remote (TV / AC / fan)", "Page", "Remote"}, {"Study timer", "Page", "Life"}, {"Money tracker", "Page", "Life"}, {"Saved places", "Page", "Life"}, {"Matatu times", "Page", "Life"}, {"College timetable", "Page", "Life"}, {"Call notes", "Page", "Life"}, {"Messages", "Page", "Life"}, {"Weather in Murang'a", "Page", "Life"}, {"News", "Page", "Life"}, {"Football scores", "Page", "Life"}, {"Music", "Page", "Life"}, {"Camera", "Page", "Life"}}) if (feature[0].toLowerCase(Locale.ROOT).contains(needle)) results.add(feature);
        for (String[] setting : new String[][]{{"Theme", "Setting", "Settings"}, {"Kenya flag", "Setting", "Settings"}, {"Big text", "Setting", "Settings"}, {"Avatar", "Setting", "Settings"}, {"Backup — save a copy", "Setting", "Settings"}, {"Emergency contact", "Setting", "Settings"}, {"Guest mode", "Setting", "Settings"}, {"Battery saver", "Setting", "Settings"}, {"Data saver", "Setting", "Settings"}, {"Weekly backup", "Setting", "Settings"}, {"Family sharing", "Setting", "Settings"}, {"Voice cloning", "Setting", "Settings"}, {"Smartwatch", "Setting", "Settings"}, {"Find my phone", "Setting", "Settings"}, {"IPA keyboard", "Setting", "Settings"}}) if (setting[0].toLowerCase(Locale.ROOT).contains(needle)) results.add(setting);
        Collections.sort(results, (a, b) -> a[0].compareToIgnoreCase(b[0]));
        if (results.isEmpty()) { homeSearchResults.addView(body("Nothing found for \"" + query.trim() + "\". Try fewer words.", MUTED), match()); return; }
        int shown = 0;
        for (String[] result : results) {
            if (shown >= 12) break;
            Button open = button(result[1] + " \u00b7 " + result[0]);
            final String target = result[2];
            open.setOnClickListener(v -> {
                if ("Remote".equals(target) && !IpaIr.hasIrEmitter(this)) { toast("This phone has no IR blaster, so there is no Remote screen on it."); return; }
                showPage(target);
            });
            homeSearchResults.addView(open, match());
            shown++;
        }
    }

    // Home quick action: save a memory without opening Ask first.
    private void quickRemember() {
        EditText input = field("What should IPA remember?");
        new AlertDialog.Builder(this).setTitle("Remember this").setView(input)
            .setPositiveButton("Save", (dialog, which) -> { String value = input.getText().toString().trim(); if (value.isEmpty()) { toast("Type the note first."); return; } if (saveRecord("memory", value.length() > 48 ? value.substring(0, 48) : value, value)) toast("Saved on this phone."); })
            .setNegativeButton("Cancel", null).show();
    }

    // Home quick action: type what to be reminded about, then pick a time.
    private void quickRemind() {
        EditText input = field("What should IPA remind you about?");
        new AlertDialog.Builder(this).setTitle("Remind me").setMessage("Type the reminder, then pick when.").setView(input)
            .setPositiveButton("Pick a time", (dialog, which) -> { String value = input.getText().toString().trim(); if (value.isEmpty()) { toast("Type the reminder first."); return; } long id = -1; try { id = store.add("task", value, ""); } catch (Exception error) { toast("The task could not be saved on this phone."); return; } pickReminderTime(id, value); })
            .setNegativeButton("Cancel", null).show();
    }

    // Pick when a reminder should pop up: quick choices, or any date + time.
    private void pickReminderTime(long taskId, String title) {
        String[] choices = {"In 15 minutes", "In 1 hour", "In 3 hours", "Tomorrow at 8:00", "Pick a date and time…"};
        new AlertDialog.Builder(this).setTitle("When should IPA remind you?").setItems(choices, (dialog, which) -> {
            Calendar when = Calendar.getInstance();
            if (which == 0) when.add(Calendar.MINUTE, 15);
            else if (which == 1) when.add(Calendar.HOUR_OF_DAY, 1);
            else if (which == 2) when.add(Calendar.HOUR_OF_DAY, 3);
            else if (which == 3) { when.add(Calendar.DAY_OF_YEAR, 1); when.set(Calendar.HOUR_OF_DAY, 8); when.set(Calendar.MINUTE, 0); when.set(Calendar.SECOND, 0); when.set(Calendar.MILLISECOND, 0); }
            else { pickReminderDateTime(taskId, title); return; }
            setTaskReminder(taskId, title, when.getTimeInMillis());
        }).setNegativeButton("Cancel", null).show();
    }

    private void pickReminderDateTime(final long taskId, final String title) {
        Calendar now = Calendar.getInstance();
        new DatePickerDialog(this, (view, year, month, day) -> {
            Calendar picked = Calendar.getInstance(); picked.set(year, month, day);
            new TimePickerDialog(this, (timeView, hour, minute) -> {
                picked.set(Calendar.HOUR_OF_DAY, hour); picked.set(Calendar.MINUTE, minute); picked.set(Calendar.SECOND, 0); picked.set(Calendar.MILLISECOND, 0);
                if (picked.getTimeInMillis() <= System.currentTimeMillis()) { toast("Pick a time in the future."); return; }
                setTaskReminder(taskId, title, picked.getTimeInMillis());
            }, now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE), true).show();
        }, now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH)).show();
    }

    // Save the reminder time and set the alarm. If pop-up reminders are
    // switched off in Android (Android 13+), say so plainly: the reminder
    // still shows in Tasks and on Home instead of failing silently.
    private void setTaskReminder(long taskId, String title, long whenMillis) {
        store.setRemindAt(taskId, whenMillis);
        ReminderReceiver.schedule(this, taskId, title, whenMillis);
        String whenText = DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(new Date(whenMillis));
        if (!ReminderReceiver.notificationsAllowed(this)) toast("Reminder saved for " + whenText + ". Pop-up reminders are off in Android, so IPA will show it in Tasks instead — turn notifications on to get a pop-up.");
        else toast("Reminder set for " + whenText + ".");
        showPage("Tasks");
    }

    private void cancelTaskReminder(long taskId) { cancelTaskReminderSilent(taskId); toast("Reminder stopped. The task stays."); showPage("Tasks"); }
    private void cancelTaskReminderSilent(long taskId) { store.setRemindAt(taskId, 0); ReminderReceiver.cancel(this, taskId); }

    // Home quick action: call or text. IPA opens the phone's own dialer or
    // contacts — you pick the person. IPA never reads your contacts itself.
    private void quickCallOrText() {
        new AlertDialog.Builder(this).setTitle("Call or text").setMessage("IPA opens the phone's dialer or contacts. You choose who to call or text — IPA does not read your contacts.")
            .setPositiveButton("Call (dialer)", (dialog, which) -> { try { startActivity(new Intent(Intent.ACTION_DIAL)); } catch (Exception error) { toast("The dialer could not be opened."); } })
            .setNeutralButton("Text (pick a contact)", (dialog, which) -> { try { Intent pick = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI); startActivityForResult(pick, CONTACT_PICK_REQUEST); } catch (Exception error) { toast("Contacts could not be opened."); } })
            .setNegativeButton("Cancel", null).show();
    }

    // When IPA opens, check for reminders whose time has passed. With the
    // notification permission they pop up; without it they stay visible in
    // Tasks and IPA says so here instead of failing silently.
    private void deliverDueReminders() {
        List<String> due = store.dueReminders(System.currentTimeMillis());
        if (due.isEmpty()) return;
        boolean allowed = ReminderReceiver.notificationsAllowed(this);
        for (String record : due) {
            String[] parts = record.split("\\|", 3); long id = Long.parseLong(parts[0]); String title = parts.length > 1 ? parts[1] : "Reminder";
            if (allowed) { ReminderReceiver.notifyTask(this, id, title); store.setRemindAt(id, 0); }
        }
        if (!allowed) toast("You have " + due.size() + (due.size() == 1 ? " reminder" : " reminders") + " waiting in Tasks — pop-up reminders are off in Android.");
    }

    // Home model status: one plain line, no need to open Settings. For the
    // offline model (Ollama) IPA actually asks the model address if it
    // answers; for an online model it just says which one is picked.
    private void refreshHomeModelStatus() {
        final TextView statusView = homeModelStatus;
        if (statusView == null) return;
        String provider = preferences.getString("provider", "ollama");
        String model = preferences.getString("model", "qwen3:4b");
        if (!"ollama".equals(provider)) { statusView.setText("Model: " + model + " (online — needs internet)"); return; }
        statusView.setText("Ollama: checking…");
        String endpoint = preferences.getString("endpoint", "http://127.0.0.1:11434");
        worker.execute(() -> {
            String message;
            try {
                HttpURLConnection connection = (HttpURLConnection) new URL(endpoint.replaceAll("/+$", "") + "/api/tags").openConnection(); connection.setConnectTimeout(2500); connection.setReadTimeout(4000);
                JSONArray models = new JSONObject(new String(connection.getInputStream().readAllBytes(), StandardCharsets.UTF_8)).optJSONArray("models"); connection.disconnect();
                boolean found = false; if (models != null) for (int i = 0; i < models.length(); i++) if (model.equals(models.getJSONObject(i).optString("name", ""))) found = true;
                message = found ? "Ollama: on — using " + model : "Ollama: on, but " + model + " is not running. Pick a running model in Settings.";
            } catch (Exception error) { message = "Ollama: off — start Ollama, or check the model address in Settings."; }
            String result = message;
            runOnUiThread(() -> { if (homeModelStatus == statusView && "Home".equals(currentPage)) statusView.setText(result); });
        });
    }

    // Backup: save a copy of Memory and Tasks as one file you can keep, and
    // load it back on this phone or a new phone. The file is plain text, not
    // locked — keep it somewhere safe. Uses Android's file picker, so IPA
    // only touches the file you pick.
    // Phase 6: pick a GGUF file with the Storage Access Framework. IPA
    // copies it once into its own folder, then loads from there — it never
    // reads another app's private folder.
    private void pickGgufFile() {
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT); intent.addCategory(Intent.CATEGORY_OPENABLE); intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/octet-stream"});
            startActivityForResult(intent, GGUF_PICK_REQUEST);
        } catch (Exception error) { toast("Your phone could not open the file picker."); }
    }

    private File copyUriToFolder(Uri uri, File folder, String prefix) {
        try {
            if (!folder.exists() && !folder.mkdirs()) return null;
            File target = new File(folder, prefix + System.currentTimeMillis() + ".jpg");
            try (InputStream in = getContentResolver().openInputStream(uri); FileOutputStream out = new FileOutputStream(target)) {
                byte[] buffer = new byte[8192]; int read; while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
            }
            return target;
        } catch (Exception ignored) { return null; }
    }

    // Backup: save a copy of Memory and Tasks as one file you can keep, and
    private void exportBackup() {
        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT); intent.addCategory(Intent.CATEGORY_OPENABLE); intent.setType("application/json");
            intent.putExtra(Intent.EXTRA_TITLE, "ipa-backup-" + new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date()) + ".json");
            startActivityForResult(intent, EXPORT_REQUEST);
        } catch (Exception error) { toast("Your phone could not open the file picker."); }
    }

    private void importBackup() {
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT); intent.addCategory(Intent.CATEGORY_OPENABLE); intent.setType("application/json");
            startActivityForResult(intent, IMPORT_REQUEST);
        } catch (Exception error) { toast("Your phone could not open the file picker."); }
    }

    private String buildBackupJson() throws Exception {
        JSONObject root = new JSONObject(); root.put("app", "IPA"); root.put("version", 1); root.put("exported_at", System.currentTimeMillis());
        JSONArray records = new JSONArray();
        for (String line : store.allRecords()) {
            String[] parts = line.split("\u001f", 7);
            JSONObject record = new JSONObject(); record.put("kind", parts[1]); record.put("title", parts[2]); record.put("body", parts[3]); record.put("done", "1".equals(parts[4])); record.put("remind_at", Long.parseLong(parts[5])); record.put("created_at", Long.parseLong(parts[6])); records.put(record);
        }
        root.put("records", records); return root.toString(2);
    }

    private String readAllText(InputStream in) throws Exception {
        StringBuilder out = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) { String line; while ((line = reader.readLine()) != null) out.append(line).append("\n"); }
        return out.toString();
    }

    private void showAsk() {
        title("Ask IPA", "Local commands work offline. The local model answers only when it is running.");
        avatar("Idle");
        LinearLayout transcript = new LinearLayout(this); transcript.setOrientation(LinearLayout.VERTICAL); transcript.setTag("transcript"); content.addView(transcript, match());
        for (String line : transcriptLines) { int split = line.indexOf('\n'); if (split >= 0) addChatView(transcript, line.substring(0, split), line.substring(split + 1)); }
        card("Try", "Help · status · remember: ... · find: ... · task: ...\nVoice opens Android speech recognition; offline dictation depends on the installed service.\nSay \"torch on\" or \"turn on the TV\" for the flashlight and the remote (TV needs an IR blaster).");
        LinearLayout askTools = pairRow(); Button codeHelp = button("Code help"); codeHelp.setOnClickListener(v -> codeHelpDialog(transcript)); Button ipaKeyboard = button("IPA keyboard"); addToPairRow(askTools, codeHelp, ipaKeyboard); content.addView(askTools, match());
        LinearLayout keyboardRow = new LinearLayout(this); keyboardRow.setOrientation(LinearLayout.VERTICAL); keyboardRow.setVisibility(View.GONE); keyboardRow.setTag("ipa-keyboard"); content.addView(keyboardRow, match());
        ipaKeyboard.setOnClickListener(v -> { boolean show = keyboardRow.getVisibility() != View.VISIBLE; keyboardRow.setVisibility(show ? View.VISIBLE : View.GONE); if (show && keyboardRow.getChildCount() == 0) buildIpaKeyboard(keyboardRow, input); ipaKeyboard.setText(show ? "Hide IPA keyboard" : "IPA keyboard"); });
        LinearLayout row = new LinearLayout(this); row.setGravity(Gravity.CENTER_VERTICAL);
        EditText input = new EditText(this); input.setSingleLine(false); input.setMinLines(1); input.setMaxLines(4); input.setMinimumWidth(0); input.setHint("Message IPA"); input.setTextColor(TEXT); input.setHintTextColor(MUTED); input.setImeOptions(EditorInfo.IME_ACTION_SEND); row.addView(input, new LinearLayout.LayoutParams(0, -2, 1));
        Button mic = button("Voice"); mic.setMinimumWidth(0); mic.setPadding(dp(8), dp(7), dp(8), dp(7)); mic.setOnClickListener(v -> startVoice()); row.addView(mic);
        Button send = button("Send"); send.setMinimumWidth(0); send.setPadding(dp(8), dp(7), dp(8), dp(7)); askSendButton = send; row.addView(send); content.addView(row, match());
        // When the keyboard opens, scroll so the input row stays visible.
        input.setOnFocusChangeListener((v, hasFocus) -> { if (hasFocus && pageScroll != null) pageScroll.postDelayed(() -> pageScroll.fullScroll(View.FOCUS_DOWN), 250); });
        continuousButton = button("Continuous"); continuousButton.setOnClickListener(v -> toggleContinuousVoice()); content.addView(continuousButton, match()); syncContinuousButton();
        cloudConsent = new CheckBox(this); cloudConsent.setText("Let this message use the online model"); cloudConsent.setTextColor(MUTED); cloudConsent.setVisibility(isCloudProvider(preferences.getString("provider", "ollama")) ? View.VISIBLE : View.GONE); content.addView(cloudConsent, match());
        TextView chatStatus = body("", MUTED); chatStatus.setTag("ask-chat-status"); content.addView(chatStatus, match());
        send.setOnClickListener(v -> { String message = input.getText().toString().trim(); if (!message.isEmpty()) { boolean cloud = isCloudProvider(preferences.getString("provider", "ollama")); if (cloud && (cloudConsent == null || !cloudConsent.isChecked())) { if (continuousProcessing) stopContinuousVoice(); chatStatus.setText("Let this message use the online model, then tap Send again. Your message is still here."); addChat(transcript, "IPA", "I’m ready to send this to your online model. Please approve it below and tap Send again."); return; } if (cloud && cloudConsent != null) cloudConsent.setChecked(false); input.setText(""); addChat(transcript, "You", message); saveRecord("history", "You asked", message); avatar("Thinking"); chatStatus.setText("IPA is asking your model…"); send.setEnabled(false); askIpa(message, (answer, failed) -> { send.setEnabled(true); chatStatus.setText(failed ? "Model did not answer. See the message above and check Settings." : "Response ready."); addChat(transcript, "IPA", answer); saveRecord("history", "IPA replied", answer); avatar(failed ? "Warning" : "Success"); speakReplyIfOn(answer); if (continuousProcessing) speakContinuousReply(answer, !cloud); }); } });
        input.setOnEditorActionListener((v, action, event) -> { if (action == EditorInfo.IME_ACTION_SEND) { send.performClick(); return true; } return false; });
    }

    // Code helper (idea 43): paste code, IPA spots unclosed brackets/quotes.
    private void codeHelpDialog(LinearLayout transcript) {
        EditText code = field("Paste your code here"); code.setSingleLine(false); code.setMinLines(4);
        new AlertDialog.Builder(this).setTitle("Code help").setMessage("IPA checks brackets and quotes only. It does not run your code.").setView(code)
            .setPositiveButton("Check code", (dialog, which) -> { String result = IpaIdeas.checkCode(code.getText().toString()); addChat(transcript, "IPA", result); })
            .setNegativeButton("Cancel", null).show();
    }

    // IPA keyboard (idea 38): a first step only — a simple custom keyboard
    // inside Ask (letters, space, send). This is NOT a system keyboard:
    // it cannot type in other apps. A real system keyboard needs an
    // InputMethodService, which is not built yet.
    private void buildIpaKeyboard(LinearLayout keyboardRow, EditText input) {
        TextView note = body("IPA keyboard — first step, inside Ask only. It cannot type in other apps yet.", MUTED); note.setTextSize(12); keyboardRow.addView(note, match());
        String[] rows = {"qwertyuiop", "asdfghjkl", "zxcvbnm"};
        for (String rowText : rows) {
            LinearLayout row = new LinearLayout(this); row.setGravity(Gravity.CENTER);
            for (int i = 0; i < rowText.length(); i++) {
                final String letter = String.valueOf(rowText.charAt(i));
                Button key = button(letter); key.setMinimumWidth(0); key.setPadding(dp(6), dp(4), dp(6), dp(4));
                key.setOnClickListener(v -> input.append(letter));
                row.addView(key, new LinearLayout.LayoutParams(0, -2, 1));
            }
            keyboardRow.addView(row, match());
        }
        LinearLayout bottom = new LinearLayout(this); bottom.setGravity(Gravity.CENTER);
        Button space = button("Space"); space.setOnClickListener(v -> input.append(" ")); bottom.addView(space, new LinearLayout.LayoutParams(0, -2, 2));
        Button sendKey = button("Send"); sendKey.setOnClickListener(v -> { if (askSendButton != null) askSendButton.performClick(); }); bottom.addView(sendKey, new LinearLayout.LayoutParams(0, -2, 1));
        keyboardRow.addView(bottom, match());
    }

    private void askIpa(String prompt, BiConsumer<String, Boolean> result) {
        String provider = preferences.getString("provider", "ollama");
        // Batch 4 (item 28): remember which model is used at this time of
        // day, so IPA can suggest it later. Counted once a day per model.
        IpaBatch4.recordModelUse(preferences, provider);
        String endpoint = preferences.getString("endpoint", "http://127.0.0.1:11434");
        worker.execute(() -> {
            String answer; boolean failed = false;
            String model = preferences.getString("model", "qwen3:4b");
            try {
                String apiKey = decryptSecret(preferences.getString("providerKey", ""));
                if (model.isBlank()) throw new IllegalStateException("Choose or connect a model in Settings first.");
                if (isCloudProvider(provider) && apiKey.isBlank()) throw new IllegalStateException("Add the secret key in Settings, then connect the model.");
                String irReply = IpaIr.voiceCommand(MainActivity.this, prompt);
                if (irReply != null) { answer = irReply; }
                else if (isTorchCommand(prompt)) { boolean on = prompt.toLowerCase(Locale.ROOT).contains("on"); toggleTorch(on); answer = on ? "Torch is on." : "Torch is off."; }
                else if ("direct".equals(provider)) {
                    // Phase 6 Spike 2: try the direct GGUF model first. Any
                    // failure falls back to Ollama with a plain message.
                    String directPath = preferences.getString("directModelPath", "");
                    java.io.File directFile = directPath.isBlank() ? null : new java.io.File(directPath);
                    if (directFile == null || !directFile.isFile()) { List<java.io.File> local = IpaDirectModel.localGgufFiles(MainActivity.this); directFile = local.isEmpty() ? null : local.get(0); }
                    try { answer = IpaDirectModel.generate(MainActivity.this, directFile, prompt); }
                    catch (Exception directError) {
                        String note = "That model could not open on this phone — using Ollama instead.";
                        try {
                            HttpURLConnection connection = post(endpoint.replaceAll("/+$", "") + "/api/chat", "", false, new JSONObject().put("model", model).put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", prompt))).put("stream", false));
                            String ollamaAnswer = readResponse(connection).getJSONObject("message").optString("content", "The model returned no text.");
                            answer = note + "\n\nOllama says: " + ollamaAnswer;
                        } catch (Exception ollamaError) { answer = note + " Ollama did not answer either — check it is running in Settings."; failed = true; }
                    }
                } else if ("deepseek".equals(provider)) {
                    String base = endpoint.isBlank() ? "https://api.deepseek.com/v1" : endpoint.replaceAll("/+$", "");
                    JSONArray messages = new JSONArray().put(new JSONObject().put("role", "system").put("content", "You are IPA, Ian's concise personal assistant. Answer clearly and honestly."));
                    messages.put(new JSONObject().put("role", "user").put("content", prompt));
                    JSONObject response = readResponse(post(base + "/chat/completions", apiKey, false, new JSONObject().put("model", model).put("messages", messages)));
                    JSONArray choices = response.optJSONArray("choices"); answer = choices == null || choices.length() == 0 ? "The selected model returned no text." : choices.getJSONObject(0).getJSONObject("message").optString("content", "The selected model returned no text.");
                } else if ("openai".equals(provider)) {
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
                if (fallback.startsWith("The local model did not answer")) { answer = provider + " at " + endpoint + ", model " + model + " did not reply. Check the model is running and the address is correct, then open Settings and tap Check this model works."; failed = true; }
                else answer = fallback;
            }
            final String finalAnswer = answer; final boolean didFail = failed; runOnUiThread(() -> result.accept(finalAnswer, didFail));
        });
    }

    private boolean isCloudProvider(String provider) { return "openai".equals(provider) || "gemini".equals(provider) || "openrouter".equals(provider) || "deepseek".equals(provider); }

    private boolean isTorchCommand(String prompt) { String lower = prompt == null ? "" : prompt.trim().toLowerCase(Locale.ROOT); return lower.equals("torch on") || lower.equals("torch off") || lower.equals("flashlight on") || lower.equals("flashlight off"); }

    // Flashlight by voice (idea 72): real camera flash via CameraManager.
    private void toggleTorch(boolean on) {
        try {
            CameraManager manager = getSystemService(CameraManager.class);
            if (manager == null) return;
            for (String id : manager.getCameraIdList()) {
                CameraCharacteristics c = manager.getCameraCharacteristics(id);
                Boolean hasFlash = c.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (hasFlash != null && hasFlash) { manager.setTorchMode(id, on); torchOn = on; return; }
            }
        } catch (Exception ignored) { }
    }

    private String offlineAnswer(String prompt) {
        String text = prompt.trim(); String lower = text.toLowerCase(Locale.ROOT);
        if (lower.equals("torch on") || lower.equals("flashlight on")) { toggleTorch(true); return "Torch is on."; }
        if (lower.equals("torch off") || lower.equals("flashlight off")) { toggleTorch(false); return "Torch is off."; }
        if (lower.equals("help") || lower.equals("ipa help")) return "I can answer with the local model when it is running. Offline commands: status, remember: your note, find: words, task: a task.";
        if (lower.equals("status")) return deviceSummary();
        if (lower.startsWith("remember:")) { String note = text.substring(text.indexOf(':') + 1).trim(); if (note.isEmpty()) return "Add the note after 'remember:'."; try { store.add("memory", note.length() > 48 ? note.substring(0, 48) : note, note); } catch (Exception error) { return "The note could not be saved on this phone."; } return "Saved on this phone. You can review or delete it in Memory."; }
        if (lower.startsWith("find:")) { String query = text.substring(text.indexOf(':') + 1).trim().toLowerCase(Locale.ROOT); if (query.isEmpty()) return "Add words after 'find:'."; List<String> matches = new ArrayList<>(); for (String item : store.list("memory")) { String[] parts = item.split("\\|", 4); String title = parts.length > 1 ? parts[1] : ""; String bodyText = parts.length > 2 ? parts[2] : ""; if (title.toLowerCase(Locale.ROOT).contains(query) || bodyText.toLowerCase(Locale.ROOT).contains(query)) matches.add(title + ": " + bodyText); } return matches.isEmpty() ? "No matching saved memories." : String.join("\n", matches); }
        if (lower.startsWith("task:")) { String task = text.substring(text.indexOf(':') + 1).trim(); if (task.isEmpty()) return "Add a task after 'task:'."; try { store.add("task", task, ""); } catch (Exception error) { return "The task could not be saved on this phone."; } return "Task saved on this phone."; }
        return "The local model did not answer. IPA does not use an online model unless you allow it for that message. Try 'help' or check where the model lives in Settings.";
    }

    private boolean saveRecord(String kind, String title, String body) {
        try { store.add(kind, title, body); return true; }
        catch (Exception error) { toast("This could not be saved on this phone."); return false; }
    }

    // Phase 4: Voice settings — one simple screen. Voice input, continuous
    // voice and spoken replies all live here, plus the honest wake-word status.
    private void showVoice() {
        title("Voice", "Talk to IPA. Nothing listens until you tap.");
        card("Voice input", "Tap Voice on the Ask screen, speak, and your words appear as text. Tap Send to ask. If the phone's speech service needs the internet, IPA says so — it never fails silently.");
        card("Continuous voice", "Tap Continuous and keep talking. IPA answers out loud and listens again. Tap Continuous again to stop. Leaving the Ask screen stops it too.");
        card("Spoken replies", "Every IPA reply has a Speak answer button. " + (ttsReady ? "Speech output is ready on this phone." : "Speech output is not ready on this phone yet. Check Android's text-to-speech settings."));
        // Batch 2 (item 11): voice replies — IPA reads its answers out loud
        // after Ask, not text only. One clear on/off, default on.
        Button voiceRepliesToggle = button(voiceRepliesOn() ? "Voice replies: On · Turn off" : "Voice replies: Off · Turn on");
        voiceRepliesToggle.setOnClickListener(v -> { boolean next = !voiceRepliesOn(); preferences.edit().putBoolean("voiceRepliesOn", next).apply(); toast(next ? "Voice replies are on. IPA reads its answers out loud." : "Voice replies are off. Answers stay as text — the Speak answer button still works."); showPage("Voice"); });
        content.addView(voiceRepliesToggle, match());
        card("Voice replies", "When this is on, IPA reads every answer out loud after you ask. Turn it off any time — you can still tap Speak answer on any reply.");
        boolean micGranted = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        card("Microphone", "Android: " + (micGranted ? "Allowed." : "Not allowed yet.") + "\nIPA level: " + (ipaAllows("vision.status.read") ? "Interactive or higher — voice is allowed." : "See only — voice needs the Interactive level.") + "\nIf either one says no, voice stays off and typing still works.");
        if (!micGranted) { Button askMic = button("Allow microphone"); askMic.setOnClickListener(v -> requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, VOICE_PERMISSION)); content.addView(askMic, match()); }
        Button startListening = button("Start listening"); startListening.setOnClickListener(v -> startListeningFromHome()); content.addView(startListening, match());
        Button speaker = button("Test speaker"); speaker.setOnClickListener(v -> speakOut("IPA speaker test. If you hear this, audio is working.", "ipa-speaker-test")); content.addView(speaker, match());
        card("Wake word — not ready yet", "IPA does not listen in the background. Saying \"Hey IPA\" out loud does nothing today — there is no wake-word spotter in the app yet. The next step is a small on-device spotter (Porcupine): it runs on the phone with no cloud, but it needs a free personal account, a trained \"Hey IPA\" model, and a battery and false-alarm test on this phone first. Until then, use the home-screen shortcut \"Talk to IPA\" or Start listening above — one tap, no always-on mic.");
    }

    private void showMemory() {
        title("Memory", "Saved only on this phone.");
        content.addView(searchField(), match());
        EditText note = field("A note to remember"); content.addView(note, match()); Button save = button("Save memory"); save.setOnClickListener(v -> { String value = note.getText().toString().trim(); if (!value.isEmpty() && saveRecord("memory", value.length() > 48 ? value.substring(0, 48) : value, value)) { note.setText(""); showPage("Memory"); } }); content.addView(save, match());
        Button attachPhoto = button("Attach a photo to a memory"); attachPhoto.setOnClickListener(v -> { try { Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT); intent.addCategory(Intent.CATEGORY_OPENABLE); intent.setType("image/*"); startActivityForResult(intent, PHOTO_MEMORY_REQUEST); } catch (Exception error) { toast("Your phone could not open the photo picker."); } }); content.addView(attachPhoto, match());
        // Pinned memories stay at the top (item 14).
        for (String record : IpaBatch2.sortPinnedFirst(store.list("memory"), preferences)) { String[] parts = record.split("\\|", 4); long id = Long.parseLong(parts[0]); boolean pinned = IpaBatch2.isPinned(preferences, id); String memoryBody = parts.length > 2 ? parts[2] : ""; card((pinned ? "Pinned · " : "") + (parts.length > 1 ? parts[1] : "Memory"), memoryBody);
            // Photo memory thumbnail (idea 40): the photo lives in IPA's
            // private folder; the memory body holds its path.
            File photoFile = new File(memoryBody);
            if (photoFile.isFile() && (memoryBody.endsWith(".jpg") || memoryBody.endsWith(".png") || memoryBody.endsWith(".jpeg"))) { ImageView thumb = new ImageView(this); thumb.setAdjustViewBounds(true); thumb.setMaxHeight(dp(160)); thumb.setImageURI(Uri.fromFile(photoFile)); content.addView(thumb, match()); }
            Button readAloud = button("Read this out loud"); final String toRead = memoryBody; readAloud.setOnClickListener(v -> speakOut(toRead, "ipa-memory-" + id)); content.addView(readAloud, match());
            LinearLayout row = pairRow(); Button pin = button(pinned ? "Unpin" : "Pin to top"); pin.setOnClickListener(v -> { IpaBatch2.togglePin(preferences, id); showPage("Memory"); }); Button remove = button("Delete memory"); remove.setOnClickListener(v -> { store.remove(id); showPage("Memory"); }); addToPairRow(row, pin, remove); content.addView(row, match()); }
    }

    // One search box (item 10) that searches Memory, Tasks and History
    // together. Shared by the Memory, Tasks and History screens.
    private EditText searchField() {
        EditText search = field("Search memories, tasks and history");
        search.setSingleLine(true);
        search.setOnEditorActionListener((v, action, event) -> { if (action == EditorInfo.IME_ACTION_SEARCH || action == EditorInfo.IME_ACTION_DONE) { String query = search.getText().toString().trim(); if (!query.isEmpty()) showSearchResults(query); return true; } return false; });
        return search;
    }

    private void showSearchResults(String query) {
        if (continuousListening) stopContinuousVoice();
        if (workspaceView != null) workspaceView.setVisibility(View.GONE);
        pageScroll.setVisibility(View.VISIBLE);
        currentPage = "Search"; content.removeAllViews();
        title("Search", "Results for \"" + query + "\" across memories, tasks and history.");
        List<String> memories = IpaBatch2.searchRecords(store.list("memory"), query);
        List<String> tasks = IpaBatch2.searchRecords(store.list("task"), query);
        List<String> history = IpaBatch2.searchRecords(store.list("history"), query);
        if (memories.isEmpty() && tasks.isEmpty() && history.isEmpty()) card("Nothing found", "No memories, tasks or history match \"" + query + "\". Try fewer words.");
        for (String record : memories) { String[] parts = record.split("\\|", 4); card("Memory · " + (parts.length > 1 ? parts[1] : ""), parts.length > 2 ? parts[2] : ""); }
        for (String record : tasks) { String[] parts = record.split("\\|", 4); card("Task · " + (parts.length > 1 ? parts[1] : ""), parts.length > 2 ? parts[2] : ""); }
        for (String record : history) { String[] parts = record.split("\\|", 4); card("History · " + (parts.length > 1 ? parts[1] : ""), parts.length > 2 ? parts[2] : ""); }
        Button back = button("Back to Home"); back.setOnClickListener(v -> showPage("Home")); content.addView(back, match());
        content.setAlpha(1f); content.setRotationX(0f);
        content.post(this::revealVisibleChildren);
    }

    private void showTasks() {
        title("Tasks", "Tasks saved only on this phone.");
        content.addView(searchField(), match());
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            card("Pop-up reminders are off", "Android has not allowed IPA to pop up reminders yet. Reminders still save and still show here — they just will not pop up while the app is closed.");
            Button allow = button("Allow pop-up reminders"); allow.setOnClickListener(v -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_PERMISSION)); content.addView(allow, match());
        }
        EditText task = field("Add a task"); content.addView(task, match()); Button add = button("Add task"); add.setOnClickListener(v -> { String value = task.getText().toString().trim(); if (!value.isEmpty() && saveRecord("task", value, "")) showPage("Tasks"); }); content.addView(add, match());
        // Assignment (idea 64): a task with a due date. The reminder fires
        // before the due date, using the same reminder system as tasks.
        EditText assignment = field("Add an assignment, e.g. Java coursework"); content.addView(assignment, match()); Button addAssignment = button("Add assignment with a due date"); addAssignment.setOnClickListener(v -> { String value = assignment.getText().toString().trim(); if (value.isEmpty()) { toast("Type the assignment first."); return; } String title = "[Assignment] " + value; try { long id = store.add("task", title, ""); pickReminderTime(id, title); } catch (Exception error) { toast("The assignment could not be saved on this phone."); } }); content.addView(addAssignment, match());
        for (String record : store.listTasks()) {
            String[] parts = record.split("\\|", 5); long id = Long.parseLong(parts[0]); String label = parts.length > 1 ? parts[1] : "Task"; boolean done = parts.length > 3 && "1".equals(parts[3]); long remindAt = parts.length > 4 ? Long.parseLong(parts[4]) : 0;
            String whenText = remindAt > 0 ? "\nReminds you: " + DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(new Date(remindAt)) + (remindAt <= System.currentTimeMillis() && !done ? " (time passed — see it here)" : "") : "";
            card(done ? "Done" : "To do", label + whenText);
            if (!done) {
                LinearLayout row = pairRow(); Button complete = button("Mark complete"); complete.setOnClickListener(v -> { cancelTaskReminderSilent(id); store.complete(id); showPage("Tasks"); }); Button remind = button(remindAt > 0 ? "Change reminder" : "Remind me at a time"); remind.setOnClickListener(v -> pickReminderTime(id, label)); addToPairRow(row, complete, remind); content.addView(row, match());
                if (remindAt > 0) { Button stop = button("Stop this reminder"); stop.setOnClickListener(v -> cancelTaskReminder(id)); content.addView(stop, match()); }
            }
        }
    }

    // Phase 3: Connect devices & network. Three separate choices, each off until
    // Ian turns it on. Nothing here switches on by itself, and turning one on
    // never turns on another. Fallback order when IPA needs a model or a linked
    // device: this phone first, then home network, then Tailscale, then offline.
    // Batch 4 (items 29-33): My life — study timer, money, health and
    // offline translation. Everything here is typed in by Ian and saved
    // only on this phone. Nothing is sent anywhere.
    private void showLife() {
        title("My life", "Money, health, study timer and translation — all on this phone.");
        addSectionHeading("Study timer");
        card("Study timer", "25 minutes of study, 5 minutes of rest, or 15 minutes of study. When the time is done, IPA pops a reminder.");
        studyTimerView = body("No timer running.", MUTED); content.addView(studyTimerView, match());
        LinearLayout timerRow = pairRow(); Button study25 = button("25 min study"); study25.setOnClickListener(v -> startStudyTimer(25)); Button rest5 = button("5 min rest"); rest5.setOnClickListener(v -> startStudyTimer(5)); addToPairRow(timerRow, study25, rest5); content.addView(timerRow, match());
        LinearLayout timerRow2 = pairRow(); Button study15 = button("15 min study"); study15.setOnClickListener(v -> startStudyTimer(15)); Button stopTimer = button("Stop timer"); stopTimer.setOnClickListener(v -> { if (studyTimer != null) studyTimer.cancel(); studyTimer = null; if (studyTimerView != null) studyTimerView.setText("Timer stopped."); toast("Timer stopped."); }); addToPairRow(timerRow2, study15, stopTimer); content.addView(timerRow2, match());
        addSectionHeading("Money");
        card("Money", IpaBatch4.moneySummary(store.list("money")));
        EditText moneyAmount = field("Amount, e.g. 500"); content.addView(moneyAmount, match());
        EditText moneyLabel = field("What was it? e.g. Fiverr"); content.addView(moneyLabel, match());
        moneyCategorySpinner = new Spinner(this); moneyCategorySpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, new String[]{"General", "M-PESA", "Food", "Transport", "Other"})); content.addView(moneyCategorySpinner, match());
        Button receiptPhoto = button("Add a receipt photo"); receiptPhoto.setOnClickListener(v -> { try { Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT); intent.addCategory(Intent.CATEGORY_OPENABLE); intent.setType("image/*"); startActivityForResult(intent, RECEIPT_PICK_REQUEST); } catch (Exception error) { toast("Your phone could not open the photo picker."); } }); content.addView(receiptPhoto, match());
        for (String receipt : store.list("receipt")) { String[] parts = receipt.split("\\|", 4); String path = parts.length > 2 ? parts[2] : ""; File receiptFile = new File(path); if (receiptFile.isFile()) { ImageView thumb = new ImageView(this); thumb.setAdjustViewBounds(true); thumb.setMaxHeight(dp(140)); thumb.setImageURI(Uri.fromFile(receiptFile)); content.addView(thumb, match()); card("Receipt photo", "Amount entered by hand with the money entry above — IPA does not read the amount from the photo (no OCR)."); } }
        LinearLayout moneyRow = pairRow(); Button moneyIn = button("Money in"); moneyIn.setOnClickListener(v -> addMoney(moneyAmount, moneyLabel, true)); Button moneyOut = button("Money out"); moneyOut.setOnClickListener(v -> addMoney(moneyAmount, moneyLabel, false)); addToPairRow(moneyRow, moneyIn, moneyOut); content.addView(moneyRow, match());
        int shown = 0;
        for (String record : store.list("money")) { if (shown >= 10) break; String[] parts = record.split("\\|", 4); long id = Long.parseLong(parts[0]); card((parts.length > 1 ? parts[1] : "Money"), parts.length > 2 ? parts[2] : ""); Button remove = button("Delete"); remove.setOnClickListener(v -> { store.remove(id); showPage("Life"); }); content.addView(remove, match()); shown++; }
        addSectionHeading("Health");
        card("Health", IpaBatch4.healthSummary(store.list("health")));
        Spinner healthType = new Spinner(this); String[] healthTypes = {"Sleep (hours)", "Water (glasses)", "Exercise (minutes)"}; healthType.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, healthTypes)); content.addView(healthType, match());
        EditText healthValue = field("How much? e.g. 7"); content.addView(healthValue, match());
        Button healthSave = button("Save health note"); healthSave.setOnClickListener(v -> { String value = healthValue.getText().toString().trim(); if (value.isEmpty()) { toast("Type the number first."); return; } String[] kinds = {"Sleep", "Water", "Exercise"}; String kind = kinds[healthType.getSelectedItemPosition()]; if (saveRecord("health", kind, value)) { healthValue.setText(""); showPage("Life"); } }); content.addView(healthSave, match());
        shown = 0;
        for (String record : store.list("health")) { if (shown >= 10) break; String[] parts = record.split("\\|", 4); long id = Long.parseLong(parts[0]); card((parts.length > 1 ? parts[1] : "Health"), parts.length > 2 ? parts[2] : ""); Button remove = button("Delete"); remove.setOnClickListener(v -> { store.remove(id); showPage("Life"); }); content.addView(remove, match()); shown++; }
        addSectionHeading("Translate (offline, basic)");
        card("Translate", "Basic word translation from a small list built into IPA. It works without internet, but it is not full AI translation — words it does not know are left as they are.");
        EditText translateInput = field("Type words to translate"); translateInput.setSingleLine(false); translateInput.setMinLines(2); content.addView(translateInput, match());
        final boolean[] swToEn = new boolean[]{true};
        Button direction = button("Swahili → English"); direction.setOnClickListener(v -> { swToEn[0] = !swToEn[0]; direction.setText(swToEn[0] ? "Swahili → English" : "English → Swahili"); }); content.addView(direction, match());
        TextView translateResult = body("", TEXT); content.addView(translateResult, match());
        Button translateGo = button("Translate"); translateGo.setOnClickListener(v -> { String text = translateInput.getText().toString().trim(); if (text.isEmpty()) { toast("Type something first."); return; } String[] done = IpaBatch4.translate(text, swToEn[0]); translateResult.setText(done[0] + "\n\n" + done[1]); }); content.addView(translateGo, match());
        addSectionHeading("Voice note");
        card("Voice note", "Speak a note and IPA writes it into Memory. It uses the phone's speech service, like Voice on the Ask screen.");
        Button voiceNote = button("Record a voice note"); voiceNote.setOnClickListener(v -> startVoiceNote()); content.addView(voiceNote, match());
        addLifeIdeasSections();
    }

    // Ideas 38-76 in My life: study mode, saved places, matatu times,
    // timetable, call notes, messages, weather/news/scores, music, camera,
    // torch and the sleep alarm. Everything honest: no fake weather,
    // headlines or scores — those open a website instead.
    private void addLifeIdeasSections() {
        addSectionHeading("Study mode");
        boolean studyOn = IpaIdeas.studyModeOn(preferences);
        card("Study mode", studyOn ? "Study mode is ON. IPA does not read replies out loud and the study timer runs quietly. Turn it off below when you are done." : "Study mode is off. Turn it on to silence voice replies while you study — the study timer above still works.");
        Button studyToggle = button(studyOn ? "Study mode: On · Turn off" : "Study mode: Off · Turn on");
        studyToggle.setOnClickListener(v -> { preferences.edit().putBoolean("studyModeOn", !IpaIdeas.studyModeOn(preferences)).apply(); toast(IpaIdeas.studyModeOn(preferences) ? "Study mode is on. Voice replies are silent." : "Study mode is off."); showPage("Life"); });
        content.addView(studyToggle, match());
        card("Study alarm", "When the study timer above ends, IPA pops a reminder — that is the study alarm. Start a timer, then turn Study mode on if you want quiet.");
        addSectionHeading("Saved places");
        card("Saved places", "No offline map yet — saved places only. IPA cannot show a map without internet and a map download, so this is a list of names and notes you can add to.");
        for (String place : IpaIdeas.savedPlaces(preferences)) card("Place", place);
        EditText placeField = field("Add a place, e.g. Murang'a | Near campus"); content.addView(placeField, match());
        Button addPlace = button("Add a saved place"); addPlace.setOnClickListener(v -> { String value = placeField.getText().toString().trim(); if (value.isEmpty()) { toast("Type the place first."); return; } List<String> places = IpaIdeas.savedPlaces(preferences); places.add(value); IpaIdeas.savePlaces(preferences, places); showPage("Life"); }); content.addView(addPlace, match());
        addSectionHeading("Matatu times");
        card("Matatu times", "Times you save yourself. The ones below are examples — change them to the real times.");
        for (String time : IpaIdeas.matatuTimes(preferences)) card("Matatu", time);
        EditText matatuField = field("Add a time, e.g. Murang'a → Nairobi | 06:30"); content.addView(matatuField, match());
        Button addMatatu = button("Add a matatu time"); addMatatu.setOnClickListener(v -> { String value = matatuField.getText().toString().trim(); if (value.isEmpty()) { toast("Type the time first."); return; } List<String> times = IpaIdeas.matatuTimes(preferences); times.add(value); IpaIdeas.saveMatatuTimes(preferences, times); showPage("Life"); }); content.addView(addMatatu, match());
        addSectionHeading("College timetable");
        card("College timetable", "Add your classes below. Home's \"one most important thing\" shows your next class when there is one.");
        for (String line : IpaIdeas.timetableLines(preferences)) card("Class", line.replace("|", " · "));
        Spinner dayPick = new Spinner(this); dayPick.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, new String[]{"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"})); content.addView(dayPick, match());
        EditText classTime = field("Time, e.g. 08:00"); content.addView(classTime, match());
        EditText classSubject = field("Subject, e.g. Java Programming"); content.addView(classSubject, match());
        EditText classRoom = field("Room, e.g. Lab 2 (optional)"); content.addView(classRoom, match());
        Button addClass = button("Add a class"); addClass.setOnClickListener(v -> { String subject = classSubject.getText().toString().trim(); String time = classTime.getText().toString().trim(); if (subject.isEmpty() || IpaIdeas.parseTimeMinutes(time) < 0) { toast("Type the subject and a time like 08:00 first."); return; } List<String> lines = IpaIdeas.timetableLines(preferences); lines.add(dayPick.getSelectedItem().toString() + "|" + time + "|" + subject + "|" + classRoom.getText().toString().trim()); IpaIdeas.saveTimetableLines(preferences, lines); showPage("Life"); }); content.addView(addClass, match());
        Button clearTimetable = button("Clear the timetable"); clearTimetable.setOnClickListener(v -> { IpaIdeas.saveTimetableLines(preferences, new ArrayList<>()); toast("Timetable cleared."); showPage("Life"); }); content.addView(clearTimetable, match());
        addSectionHeading("Call notes");
        card("Call notes", "After a call, type a short summary here and IPA saves it as a memory. IPA does not record or transcribe calls.");
        EditText callNote = field("What was the call about?"); content.addView(callNote, match());
        Button saveCallNote = button("Save a call note"); saveCallNote.setOnClickListener(v -> { String value = callNote.getText().toString().trim(); if (value.isEmpty()) { toast("Type the note first."); return; } if (saveRecord("memory", "Call note", value)) { callNote.setText(""); toast("Call note saved to Memory."); } }); content.addView(saveCallNote, match());
        addSectionHeading("Messages");
        String smsNote = "IPA does not read your messages by itself. This opens your SMS app.";
        if (checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED) {
            try (android.database.Cursor cursor = getContentResolver().query(Uri.parse("content://sms/inbox"), new String[]{"_id"}, null, null, null)) { smsNote = "You have allowed IPA to count messages only: " + (cursor == null ? "unknown" : cursor.getCount()) + " message(s) in your inbox. IPA does not read them — tap below to open your SMS app."; } catch (Exception ignored) { }
        }
        card("Messages", smsNote);
        Button openSms = button("Open my messages"); openSms.setOnClickListener(v -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("sms:"))); } catch (Exception error) { toast("The messages app could not be opened."); } }); content.addView(openSms, match());
        Button openMpesaSms = button("Open M-PESA messages"); openMpesaSms.setOnClickListener(v -> { try { Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("sms:")); intent.putExtra("sms_body", ""); startActivity(intent); toast("Your messages app is open — find the M-PESA thread there. Amounts are entered by hand in Money above."); } catch (Exception error) { toast("The messages app could not be opened."); } }); content.addView(openMpesaSms, match());
        addSectionHeading("Weather, news and scores");
        card("Weather in Murang'a", "Needs internet and a weather source — not connected yet. IPA does not guess the weather. Tap below to open a weather site.");
        Button weatherSite = button("Open the weather site"); weatherSite.setOnClickListener(v -> openWebLink("https://www.google.com/search?q=Murang%27a+weather")); content.addView(weatherSite, match());
        card("News", "No headlines here — IPA does not make up news. Tap below to open a news site.");
        Button newsSite = button("Open the news site"); newsSite.setOnClickListener(v -> openWebLink("https://www.bbc.com/news")); content.addView(newsSite, match());
        String favTeam = preferences.getString("favTeam", "");
        card("Football scores", favTeam.isBlank() ? "Pick your team below, then open live scores. IPA does not make up scores." : "Your team: " + favTeam + ". Tap below to open live scores — IPA does not make up scores.");
        EditText teamField = field("Your team, e.g. Gor Mahia"); teamField.setText(favTeam); content.addView(teamField, match());
        Button saveTeam = button("Save my team"); saveTeam.setOnClickListener(v -> { preferences.edit().putString("favTeam", teamField.getText().toString().trim()).apply(); toast("Team saved."); showPage("Life"); }); content.addView(saveTeam, match());
        Button scoresSite = button("Open live scores"); scoresSite.setOnClickListener(v -> openWebLink("https://www.google.com/search?q=football+live+scores")); content.addView(scoresSite, match());
        addSectionHeading("Music, camera and torch");
        card("Music", "IPA opens your music player and plays audio files you pick. No streaming — IPA is not connected to any music service.");
        Button musicPlayer = button("Open the music player"); musicPlayer.setOnClickListener(v -> { try { startActivity(new Intent(MediaStore.INTENT_ACTION_MUSIC_PLAYER)); } catch (Exception error) { toast("No music player app is available on this phone."); } }); content.addView(musicPlayer, match());
        Button cameraHelper = button("Open the camera"); cameraHelper.setOnClickListener(v -> chooseCamera()); content.addView(cameraHelper, match());
        Button torchButton = button(torchOn ? "Torch: On · Turn off" : "Torch: Off · Turn on"); torchButton.setOnClickListener(v -> { toggleTorch(!torchOn); toast(torchOn ? "Torch is on." : "Torch is off."); showPage("Life"); }); content.addView(torchButton, match());
        addSectionHeading("Sleep alarm");
        card("Sleep alarm", "Set your sleep time and wake-up time. IPA suggests a wake time 7 hours 30 minutes after you sleep (five 90-minute sleep cycles) — a simple suggestion, not a sleep study.");
        EditText sleepTime = field("Sleep time, e.g. 23:00"); sleepTime.setText(preferences.getString("sleepTime", "")); content.addView(sleepTime, match());
        EditText wakeTime = field("Wake-up time, e.g. 06:30"); wakeTime.setText(preferences.getString("wakeTime", "")); content.addView(wakeTime, match());
        Button suggestWake = button("Suggest the best wake time"); suggestWake.setOnClickListener(v -> { int minutes = IpaIdeas.parseTimeMinutes(sleepTime.getText().toString().trim()); if (minutes < 0) { toast("Type a sleep time like 23:00 first."); return; } String suggestion = IpaIdeas.suggestWakeTime(minutes / 60, minutes % 60); wakeTime.setText(suggestion); toast("Suggested wake time: " + suggestion + "."); }); content.addView(suggestWake, match());
        Button setWakeReminder = button("Set a wake-up reminder"); setWakeReminder.setOnClickListener(v -> { String wake = wakeTime.getText().toString().trim(); int minutes = IpaIdeas.parseTimeMinutes(wake); if (minutes < 0) { toast("Type a wake-up time like 06:30 first."); return; } preferences.edit().putString("sleepTime", sleepTime.getText().toString().trim()).putString("wakeTime", wake).apply(); Calendar when = Calendar.getInstance(); when.set(Calendar.HOUR_OF_DAY, minutes / 60); when.set(Calendar.MINUTE, minutes % 60); when.set(Calendar.SECOND, 0); when.set(Calendar.MILLISECOND, 0); if (when.getTimeInMillis() <= System.currentTimeMillis()) when.add(Calendar.DAY_OF_YEAR, 1); try { long id = store.add("task", "Wake up at " + wake, ""); setTaskReminder(id, "Wake up at " + wake, when.getTimeInMillis()); } catch (Exception error) { toast("The wake-up reminder could not be saved."); } }); content.addView(setWakeReminder, match());
    }

    private void openWebLink(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception error) { toast("The browser could not be opened."); }
    }

    private void addMoney(EditText amountField, EditText labelField, boolean in) {
        String amountText = amountField.getText().toString().trim();
        String label = labelField.getText().toString().trim();
        // M-PESA tracker (idea 61): a manual category. Amounts are typed
        // in by hand — IPA never reads M-PESA messages by itself.
        if (moneyCategorySpinner != null && moneyCategorySpinner.getSelectedItemPosition() > 0) label = "[" + moneyCategorySpinner.getSelectedItem().toString() + "] " + label;
        if (amountText.isEmpty() || label.isEmpty()) { toast("Type the amount and what it was first."); return; }
        long amount;
        try { amount = Long.parseLong(amountText.replace(",", "")); } catch (NumberFormatException error) { toast("The amount must be a number, e.g. 500."); return; }
        if (amount <= 0) { toast("The amount must be more than zero."); return; }
        if (saveRecord("money", label, (in ? "+" : "-") + amount)) { amountField.setText(""); labelField.setText(""); showPage("Life"); }
    }

    private void startStudyTimer(int minutes) {
        if (studyTimer != null) studyTimer.cancel();
        long total = minutes * 60L * 1000L;
        studyTimer = new CountDownTimer(total, 1000) {
            public void onTick(long left) { if (studyTimerView != null) studyTimerView.setText("Time left: " + IpaBatch4.formatRemaining(left)); }
            public void onFinish() { if (studyTimerView != null) studyTimerView.setText("Time is done."); toast("Study time is done."); ReminderReceiver.notifyTask(MainActivity.this, 987654, "Study time is done — take a break."); }
        }.start();
        if (studyTimerView != null) studyTimerView.setText("Time left: " + IpaBatch4.formatRemaining(total));
        toast(minutes + " minute timer started.");
    }

    // Batch 4 (item 30): record a voice note with the phone's speech
    // service, then save the words as a memory.
    private void startVoiceNote() {
        if (!ipaAllows("vision.status.read")) { askIpaLevel("interactive", "voice notes", this::startVoiceNote); return; }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { toast("No speech recognition service is available on this phone."); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { toast("Allow the microphone in Android settings first — tap Voice on the Ask screen once to allow it."); return; }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH); intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM); intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-KE"); intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        try { startActivityForResult(intent, VOICE_NOTE_REQUEST); } catch (Exception e) { toast("No speech recognition service is available on this phone."); }
    }

    // Batch 4 (item 34): emergency help. The contact is Ian's own choice,
    // saved in Settings. Nothing is sent by itself — this opens a text
    // message Ian can read and send, or the dialer to call.
    private void emergencyHelp() {
        String name = preferences.getString("emergencyName", "");
        String phone = preferences.getString("emergencyPhone", "");
        if (phone.isBlank()) { toast("No emergency contact yet. Choose one in Settings first."); showPage("Settings"); return; }
        String who = name.isBlank() ? phone : name;
        new AlertDialog.Builder(this).setTitle("Emergency help").setMessage("Contact " + who + "? IPA opens the message or the dialer — you send it or make the call. IPA never sends anything by itself.")
            .setPositiveButton("Call " + who, (dialog, which) -> { try { startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(phone)))); } catch (Exception error) { toast("The dialer could not be opened."); } })
            .setNeutralButton("Text " + who, (dialog, which) -> { try { Intent text = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(phone))); text.putExtra("sms_body", IpaBatch4.emergencyText()); startActivity(text); } catch (Exception error) { toast("Messages could not be opened."); } })
            .setNegativeButton("Cancel", null).show();
    }

    private void showNetwork() {
        if (!inSettingsSection) title("Connect devices", "Nothing here turns on by itself. You choose each one.");
        networkStatus = body(connectionStatusText(), TEXT); networkStatus.setPadding(dp(12), dp(10), dp(12), dp(10)); networkStatus.setBackground(background(SURFACE, 18)); content.addView(networkStatus, match());
        card("How IPA connects", "IPA tries first: this phone, then your home network, then Tailscale, then offline. If one way fails, IPA tells you — it never jumps to the internet on its own.");
        card("1 · Use laptop internet (Tailscale)", "Your phone uses your laptop's internet from anywhere, through Tailscale. The laptop must stay on and awake, and your phone's internet will be slower. IPA cannot switch Tailscale on by itself: install Tailscale on this phone, make the laptop share its internet, approve it, then pick the laptop in the Tailscale app.");
        boolean exitOn = preferences.getBoolean("exitNodeOn", false);
        Button exitToggle = button(exitOn ? "Laptop internet: On · Turn off" : "Laptop internet: Off · Turn on");
        exitToggle.setOnClickListener(v -> { boolean next = !preferences.getBoolean("exitNodeOn", false); preferences.edit().putBoolean("exitNodeOn", next).apply(); auditPermission(next ? "laptop internet (Tailscale) turned on" : "laptop internet (Tailscale) turned off"); toast(next ? "Laptop internet is on in IPA. Also pick the laptop in the Tailscale app." : "Laptop internet is off. Your phone uses its own connection again."); refreshCurrent(); });
        content.addView(exitToggle, match());
        card("2 · Link workspaces (phone and laptop)", "See the laptop workspace from this phone, and this phone's workspace from the laptop. This gives access to your own workspace only — it does not give IPA any new abilities. You can turn the link off any time.");
        EditText laptopAddress = field("Laptop address · for example http://100.64.1.1:3114");
        laptopAddress.setText(preferences.getString("laptopAddress", "")); content.addView(laptopAddress, match());
        boolean linkOn = preferences.getBoolean("linkWorkspaceOn", false);
        Button linkToggle = button(linkOn ? "Workspace link: On · Turn off" : "Save and turn on workspace link");
        linkToggle.setOnClickListener(v -> {
            if (linkOn) { preferences.edit().putBoolean("linkWorkspaceOn", false).apply(); auditPermission("workspace link turned off"); toast("Workspace link is off."); refreshCurrent(); return; }
            String address = laptopAddress.getText().toString().trim().replaceAll("/+$", "");
            if (address.isBlank() || !isAllowedOllamaAddress(address) && !address.startsWith("http://127.0.0.1:") && !address.startsWith("http://localhost:")) { toast("Type the laptop address first. Use the laptop over USB, your home network, or Tailscale (100.x.x.x)."); return; }
            preferences.edit().putString("laptopAddress", address).putBoolean("linkWorkspaceOn", true).apply(); auditPermission("workspace link turned on to " + address); toast("Workspace link saved. Tap Workspace to open the laptop workspace."); refreshCurrent();
        });
        content.addView(linkToggle, match());
        Button checkLink = button("Check the laptop link"); checkLink.setOnClickListener(v -> checkLaptopLink()); content.addView(checkLink, match());
        card("3 · Device abilities", "What IPA may do on your devices. Android and IPA must both say yes. Nothing is allowed by installing the app, by linking, or by using the laptop internet.");
        if (!inSettingsSection) { Button abilities = button("Open device abilities"); abilities.setOnClickListener(v -> showPage("Permissions")); content.addView(abilities, match()); }
        card("Your level now", ipaRevoked() ? "All access stopped. IPA can do nothing on this phone until you allow it again." : "Level: " + ipaLevelName(ipaLevel()) + " — " + IPA_LEVEL_TEXT[ipaLevelIndex()]);
    }

    private String connectionStatusText() {
        String transport = "Offline";
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        if (cm != null && cm.getActiveNetwork() != null) { NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork()); if (caps != null) transport = caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ? "Wi-Fi connected" : caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ? "Mobile data connected" : "Network connected"; }
        String link = preferences.getBoolean("linkWorkspaceOn", false) ? "Laptop link: on (" + preferences.getString("laptopAddress", "") + ")" : "Laptop link: off";
        String exit = preferences.getBoolean("exitNodeOn", false) ? "Laptop internet (Tailscale): on in IPA — also check the Tailscale app" : "Laptop internet (Tailscale): off";
        return transport + "\n" + link + "\n" + exit;
    }

    private void checkLaptopLink() {
        String address = preferences.getString("laptopAddress", "").trim();
        if (address.isBlank() || !preferences.getBoolean("linkWorkspaceOn", false)) { toast("Save the laptop address and turn the link on first."); return; }
        toast("Checking the laptop link…");
        worker.execute(() -> {
            String message;
            try { HttpURLConnection connection = (HttpURLConnection) new URL(address.replaceAll("/+$", "") + "/").openConnection(); connection.setConnectTimeout(3000); connection.setReadTimeout(5000); int code = connection.getResponseCode(); connection.disconnect(); message = code >= 200 && code < 400 ? "The laptop answered. The link works." : "The laptop did not answer (code " + code + "). Check the laptop is on and the address is right."; }
            catch (Exception error) { message = "Could not reach the laptop at that address. Check the laptop is on, the link address is right, and Tailscale or USB is connected."; }
            String result = message; runOnUiThread(() -> toast(result));
        });
    }

    // Workspace address: the linked laptop when the link is on, else the USB link.
    private String workspaceBaseUrl() { if (preferences.getBoolean("linkWorkspaceOn", false)) { String saved = preferences.getString("laptopAddress", "").trim().replaceAll("/+$", ""); if (!saved.isBlank()) return saved; } return "http://127.0.0.1:3114"; }
    private boolean isWorkspaceHost(String host) { if (host == null) return false; if ("127.0.0.1".equals(host) || "localhost".equals(host)) return true; String saved = preferences.getString("laptopAddress", ""); try { String savedHost = new URL(saved).getHost(); return host.equals(savedHost); } catch (Exception ignored) { return false; } }
    private int workspacePort() { if (preferences.getBoolean("linkWorkspaceOn", false)) { try { int port = new URL(preferences.getString("laptopAddress", "")).getPort(); if (port > 0) return port; } catch (Exception ignored) { } } return 3114; }

    // Phase 3: Device abilities & permissions — the two layers, side by side.
    // Android layer: what the phone allows. IPA layer: what Ian allows per device.
    // Both must say yes. Read-only status first; files and control need higher
    // levels and are asked for separately. Location, contacts, messages and call
    // history are never asked for.
    private void showPermissions() {
        if (!inSettingsSection) title("Device abilities", "Two locks. Android and IPA must both say yes.");
        card("Android — what this phone allows", "Android asks at the moment IPA needs it. If you say no, that ability stays off and the rest of IPA keeps working.");
        permissionRow("Microphone", Manifest.permission.RECORD_AUDIO, "Voice input and continuous voice.", CONTINUOUS_VOICE_PERMISSION);
        permissionRow("Camera", Manifest.permission.CAMERA, "Photos you take with IPA.", CAMERA_REQUEST);
        permissionRow("Bluetooth", Manifest.permission.BLUETOOTH_CONNECT, "Seeing paired Bluetooth devices.", BLUETOOTH_PERMISSION);
        card("Internet", "Always on — needed to reach a model. This is a normal Android permission with no pop-up.");
        card("IPA never asks for", "Location · Contacts · Messages · Call history. None of these are needed, and none are requested.");
        card("IPA level for this phone", ipaRevoked() ? "All access stopped. IPA can do nothing on this phone until you allow it again." : "Level: " + ipaLevelName(ipaLevel()) + " — " + IPA_LEVEL_TEXT[ipaLevelIndex()] + "\nDefault for every device is See only. Raising a level is your choice, per device, and it is written down below.");
        for (int i = 0; i < IPA_LEVELS.length; i++) {
            String level = IPA_LEVELS[i];
            card("Level " + (i + 1) + " · " + IPA_LEVEL_NAMES[i], IPA_LEVEL_TEXT[i]);
            if (!level.equals(ipaLevel()) || ipaRevoked()) { Button allow = button("Allow " + IPA_LEVEL_NAMES[i] + " on this phone"); final String chosen = level; allow.setOnClickListener(v -> confirmIpaLevel(chosen, null)); content.addView(allow, match()); }
            else { TextView inUse = body("In use now.", MINT); content.addView(inUse); }
        }
        card("What each level lets IPA do", abilityTable());
        Button revoke = button(ipaRevoked() ? "Allow access again" : "Stop all access");
        revoke.setOnClickListener(v -> {
            if (ipaRevoked()) { preferences.edit().putBoolean("ipa_revoked", false).apply(); auditPermission("access restored after stop"); toast("Access is allowed again at level " + ipaLevel() + "."); }
            else { preferences.edit().putBoolean("ipa_revoked", true).apply(); auditPermission("ALL access stopped (revoked)"); toast("All access stopped. IPA can do nothing on this phone now."); }
            refreshCurrent();
        });
        content.addView(revoke, match());
        String audit = preferences.getString("perm_audit", "");
        card("What you allowed — and when", audit.isEmpty() ? "Nothing yet. Every change you make here is written down with the time." : audit);
    }

    private void permissionRow(String name, String permission, String what, int requestCode) {
        boolean granted = checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
        card(name, what + "\nAndroid: " + (granted ? "Allowed." : "Not allowed yet."));
        if (!granted) { Button ask = button("Ask Android for " + name); ask.setOnClickListener(v -> requestPermissions(new String[]{permission}, PERMISSION_SCREEN_REQUEST)); content.addView(ask, match()); }
        Button settings = button("Open Android settings for IPA"); settings.setOnClickListener(v -> { try { Intent intent = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS); intent.setData(Uri.parse("package:" + getPackageName())); startActivity(intent); } catch (Exception error) { toast("Android settings could not be opened."); } }); content.addView(settings, match());
    }

    private String abilityTable() {
        StringBuilder out = new StringBuilder();
        out.append("See device status — needs See only — ").append(ipaAllows("status.read") ? "allowed now." : "not allowed.").append("\n");
        out.append("Voice input — needs Android microphone + level Interactive — ").append(androidAndIpa(Manifest.permission.RECORD_AUDIO, "vision.status.read")).append("\n");
        out.append("Take a photo — needs Android camera + level Interactive — ").append(androidAndIpa(Manifest.permission.CAMERA, "vision.status.read")).append("\n");
        out.append("Paired Bluetooth devices — needs Android Bluetooth + level Apps — ").append(androidAndIpa(Manifest.permission.BLUETOOTH_CONNECT, "game.status.read")).append("\n");
        out.append("Files you pick — needs level Files — not built yet; your choice is saved now and IPA will ask again when it is ready.").append("\n");
        out.append("Control a device — needs level Device-management — not built yet; same as files, your choice is saved now.");
        return out.toString();
    }

    private String androidAndIpa(String permission, String capability) {
        boolean android = checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
        boolean ipa = ipaAllows(capability);
        if (android && ipa) return "allowed now.";
        if (!android && !ipa) return "needs Android permission and the IPA level.";
        if (!android) return "needs Android permission.";
        return "needs the IPA level.";
    }

    private int ipaLevelIndex() { String level = ipaLevel(); for (int i = 0; i < IPA_LEVELS.length; i++) if (IPA_LEVELS[i].equals(level)) return i; return 0; }
    private String ipaLevel() { return preferences.getString("ipa_level", "view-only"); }
    private boolean ipaRevoked() { return preferences.getBoolean("ipa_revoked", false); }
    private boolean ipaAllows(String capability) {
        if (ipaRevoked()) return false;
        for (String allowed : IPA_LEVEL_CAPS[ipaLevelIndex()]) if (allowed.equals(capability)) return true;
        return false;
    }

    private void setIpaLevel(String level) {
        preferences.edit().putString("ipa_level", level).putBoolean("ipa_revoked", false).apply();
        auditPermission("level set to " + level + " on this phone");
    }

    private void auditPermission(String event) {
        String stamp = DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(new Date());
        String log = preferences.getString("perm_audit", "");
        String line = stamp + " · " + event;
        String[] lines = (line + (log.isEmpty() ? "" : "\n" + log)).split("\n");
        StringBuilder kept = new StringBuilder();
        for (int i = 0; i < Math.min(lines.length, 10); i++) { if (i > 0) kept.append("\n"); kept.append(lines[i]); }
        preferences.edit().putString("perm_audit", kept.toString()).apply();
    }

    private void confirmIpaLevel(String level, Runnable after) {
        new AlertDialog.Builder(this)
            .setTitle("Allow " + ipaLevelName(level) + " on this phone?")
            .setMessage(IPA_LEVEL_TEXT[java.util.Arrays.asList(IPA_LEVELS).indexOf(level)] + "\n\nYou can stop all access any time in Settings → Device abilities.")
            .setPositiveButton("Allow", (dialog, which) -> { setIpaLevel(level); toast("Level " + ipaLevelName(level) + " allowed on this phone."); if (after != null) after.run(); else refreshCurrent(); })
            .setNegativeButton("Not now", null).show();
    }

    private void askIpaLevel(String level, String what, Runnable after) {
        new AlertDialog.Builder(this)
            .setTitle("IPA needs your OK")
            .setMessage("To use " + what + ", allow " + ipaLevelName(level) + " on this phone. " + IPA_LEVEL_TEXT[java.util.Arrays.asList(IPA_LEVELS).indexOf(level)])
            .setPositiveButton("Allow " + level, (dialog, which) -> { setIpaLevel(level); if (after != null) after.run(); })
            .setNegativeButton("Not now", (dialog, which) -> toast("That stays off. The rest of IPA keeps working."))
            .show();
    }

    private void showHistory() {
        title("Recent actions", "Your past questions and answers, saved only on this phone.");
        content.addView(searchField(), match());
        List<String> history = store.list("history");
        if (history.isEmpty()) card("Nothing yet", "Your questions and IPA replies will appear here.");
        for (String record : history) {
            String[] parts = record.split("\\|", 4); long id = Long.parseLong(parts[0]); String label = parts.length > 1 ? parts[1] : "Action"; String detail = parts.length > 2 ? parts[2] : "";
            card(label, detail);
            if ("You asked".equals(label)) { Button repeat = button("Repeat this question"); repeat.setOnClickListener(v -> { String prompt = detail; showPage("Ask"); EditText input = findInput(); if (input != null) input.setText(prompt); }); content.addView(repeat, match()); }
        }
        Button clear = button("Clear history"); clear.setOnClickListener(v -> { store.clearKind("history"); showPage("History"); }); content.addView(clear, match());
    }

    private void showHardwareTests() {
        if (!inSettingsSection) title("Device tests", "Tests run only when you tap them. Android may ask for permission first.");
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
        LinearLayout cameraButtons = pairRow(); Button back = button("Test back camera"); Button front = button("Test front camera"); addToPairRow(cameraButtons, back, front); content.addView(cameraButtons, match());
        back.setOnClickListener(v -> openCamera(false)); front.setOnClickListener(v -> openCamera(true));
        Button microphone = button("Test microphone with voice typing"); microphone.setOnClickListener(v -> startVoice()); content.addView(microphone, match());
        Button speaker = button("Test speaker"); speaker.setOnClickListener(v -> speakOut("IPA speaker test. If you hear this, audio is working.", "ipa-speaker-test")); content.addView(speaker, match());
        BluetoothAdapter adapter = null; try { BluetoothManager manager = getSystemService(BluetoothManager.class); if (manager != null) adapter = manager.getAdapter(); } catch (Exception ignored) { }
        String bluetoothStatus; try { bluetoothStatus = adapter == null ? "No Bluetooth adapter reported." : adapter.isEnabled() ? "Bluetooth is on." : "Bluetooth is off."; } catch (SecurityException denied) { bluetoothStatus = "Android Bluetooth access has not been granted to IPA."; }
        card("Bluetooth", bluetoothStatus);
        Button paired = button("Check paired devices"); paired.setOnClickListener(v -> showPairedBluetooth()); content.addView(paired, match());
        Button bluetooth = button("Open Bluetooth settings"); bluetooth.setOnClickListener(v -> { try { startActivity(new Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS)); } catch (Exception error) { toast("Bluetooth settings could not be opened."); } }); content.addView(bluetooth, match());
        Button refresh = button("Refresh hardware status"); refresh.setOnClickListener(v -> refreshCurrent()); content.addView(refresh, match());
    }

    // Settings is now the one place for everything: the old scattered More
    // menu (Devices, Tests, History, Settings) is gone. History lives in
    // Workspace ("See recent actions"). Device tests are the last section
    // here. Simple mode shows only the basics; Advanced shows everything.
    private void showSettings() {
        title("Settings", "One place for everything in IPA.");
        inSettingsSection = true;
        card(isSimpleMode() ? "Simple mode is on" : "Advanced mode is on", isSimpleMode() ? "You see the basics: Ask, Memory, Tasks and Home. Turn Advanced on to see models, devices and tests." : "You see everything: models, devices, tests and what IPA may do.");
        Button modeToggle = button(isSimpleMode() ? "Show everything (Advanced mode)" : "Back to Simple mode");
        modeToggle.setOnClickListener(v -> { boolean nextSimple = !isSimpleMode(); preferences.edit().putBoolean("simpleMode", nextSimple).apply(); rebuildNavigation(); toast(nextSimple ? "Simple mode is on. Only the basics are shown." : "Advanced mode is on. Everything is shown."); showPage("Settings"); });
        content.addView(modeToggle, match());
        addSectionHeading("Appearance");
        TextView themeLabel = body("Theme", MINT); themeLabel.setTypeface(Typeface.DEFAULT, Typeface.BOLD); content.addView(themeLabel);
        Spinner theme = new Spinner(this); String[] themes = {"Forest glass", "Arctic glass", "Graphite glass", "AMOLED glass", "Nyumbani \u00b7 Safari", "Mombasa \u00b7 Coast", "Nairobi Night", "Maasai Red", "Coffee Brown", "Midnight Galaxy", "Green & Gold", "Lake Sunset"}; theme.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, themes)); String savedTheme = preferences.getString("theme", "forest"); theme.setSelection(java.util.Arrays.asList("forest", "arctic", "graphite", "amoled", "nyumbani", "mombasa", "nairobi", "maasai", "coffee", "galaxy", "greengold", "lakesunset").indexOf(savedTheme)); theme.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() { public void onNothingSelected(android.widget.AdapterView<?> parent) { } public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) { String[] keys = {"forest", "arctic", "graphite", "amoled", "nyumbani", "mombasa", "nairobi", "maasai", "coffee", "galaxy", "greengold", "lakesunset"}; String next = keys[position]; if (!next.equals(preferences.getString("theme", "forest"))) { preferences.edit().putString("theme", next).putString("themeMode", "manual").apply(); applyTheme(next); showPage("Settings"); } } }); content.addView(theme, match());
        // Batch 2 (item 15): automatic theme — dark AMOLED at night or when
        // battery saver is on, your picked theme in the day. Manual pick wins.
        Spinner themeMode = new Spinner(this); String[] themeModes = {"Theme: I choose", "Theme: Automatic (dark at night)"}; themeMode.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, themeModes)); themeMode.setSelection("auto".equals(preferences.getString("themeMode", "manual")) ? 1 : 0); themeMode.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() { public void onNothingSelected(android.widget.AdapterView<?> parent) { } public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) { String mode = position == 1 ? "auto" : "manual"; if (!mode.equals(preferences.getString("themeMode", "manual"))) { preferences.edit().putString("themeMode", mode).apply(); applyTheme(resolveTheme()); toast(mode.equals("auto") ? "Automatic theme is on: dark at night or when battery saver is on." : "You choose the theme."); showPage("Settings"); } } }); content.addView(themeMode, match());
        Button flagToggle = button(flagOn() ? "Kenya flag: On \u00b7 Turn off" : "Kenya flag: Off \u00b7 Turn on");
        flagToggle.setOnClickListener(v -> { boolean next = !flagOn(); preferences.edit().putBoolean("kenyaFlagOn", next).apply(); updateBackgroundOverlay(); toast(next ? "Kenya flag is on. It waves at the top of the screen on every theme." : "Kenya flag is off."); showPage("Settings"); });
        content.addView(flagToggle, match());
        card("Kenya flag", "A waving Kenya flag, almost see-through, at the top quarter of the screen. It stays on every theme until you turn it off here.");
        Button bigTextToggle = button(isBigText() ? "Big text: On \u00b7 Turn off" : "Big text: Off \u00b7 Turn on");
        bigTextToggle.setOnClickListener(v -> { boolean next = !isBigText(); preferences.edit().putBoolean("bigText", next).apply(); toast(next ? "Big text is on." : "Big text is off."); showPage("Settings"); });
        content.addView(bigTextToggle, match());
        // Face avatar: Ian's own face (animated) or the beaver. Default face.
        TextView avatarLabel = body("Avatar", MINT); avatarLabel.setTypeface(Typeface.DEFAULT, Typeface.BOLD); content.addView(avatarLabel);
        card("Avatar", "Your face is the IPA avatar. It blinks while idle, leans in while listening, and moves while speaking. Pick the beaver instead any time.");
        Spinner avatarPick = new Spinner(this); String[] avatarLabels = {"My face (animated)", "Beaver"}; avatarPick.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, avatarLabels)); avatarPick.setSelection(avatarIsFace() ? 0 : 1); avatarPick.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() { public void onNothingSelected(android.widget.AdapterView<?> parent) { } public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) { String next = position == 1 ? "beaver" : "face"; if (!next.equals(preferences.getString("avatarStyle", "face"))) { preferences.edit().putString("avatarStyle", next).apply(); toast(next.equals("face") ? "Avatar is your face." : "Avatar is the beaver."); showPage("Settings"); } } }); content.addView(avatarPick, match());
        // Settings avatar stays small (~64dp), with the gold Nyumbani
        // border, and still opens the CV site on tap.
        ImageView settingsAvatar = new ImageView(this); settingsAvatar.setImageResource(avatarDrawable()); settingsAvatar.setScaleType(ImageView.ScaleType.CENTER_CROP); settingsAvatar.setBackground(avatarBackground()); settingsAvatar.setClipToOutline(true); makeAvatarOpenCv(settingsAvatar); LinearLayout.LayoutParams settingsAvatarParams = new LinearLayout.LayoutParams(dp(64), dp(64)); content.addView(settingsAvatar, settingsAvatarParams);
        addBackupSection();
        addBatch4SafetySection();
        addSecondDeviceSyncSection();
        addIdeasSettingsSection();
        if (isSimpleMode()) { card("More in Advanced mode", "Models, Connect devices, device abilities and device tests live here too, in Advanced mode. Tap \"Show everything\" above to see them."); makeSectionsCollapsible(); inSettingsSection = false; return; }
        addModelSection();
        addSectionHeading("Connect devices");
        showNetwork();
        addSectionHeading("Device abilities");
        showPermissions();
        card("This phone", deviceSummary());
        addSectionHeading("Device tests");
        showHardwareTests();
        makeSectionsCollapsible();
        inSettingsSection = false;
    }

    // Ideas 38-76 in Settings: voice cloning + smartwatch placeholders
    // (honest, not ready), family sharing, battery/data saver, weekly
    // backup, find my phone, the widget note and the IR Remote entry.
    private void addIdeasSettingsSection() {
        addSectionHeading("New ideas");
        card("IPA keyboard", "A simple keyboard inside Ask (letters, space, send) — a first step. It cannot type in other apps yet: a real system keyboard needs an InputMethodService, which is not built yet. Open Ask and tap \"IPA keyboard\" to try it.");
        Button openKeyboard = button("Open Ask and try the IPA keyboard"); openKeyboard.setOnClickListener(v -> showPage("Ask")); content.addView(openKeyboard, match());
        card("Voice cloning — not ready", "Cloning IPA's voice needs a recording of Ian's voice and a voice model, and it is not built yet. IPA does not fake a cloned voice. When it is ready, it will ask for a voice sample first.");
        card("Smartwatch — not ready", "No watch connected — IPA on a watch is not ready yet. Nothing is installed on a watch, and IPA does not pretend otherwise.");
        addSectionHeading("Family sharing");
        String familyName = preferences.getString("familyName", "");
        String familyPhone = preferences.getString("familyPhone", "");
        card("Family", familyPhone.isBlank() ? "No trusted contact picked yet. Pick one person below — IPA shares nothing by itself. You choose one memory or task and tap Share; it goes through the normal share sheet." : "Trusted contact: " + (familyName.isBlank() ? familyPhone : familyName + " · " + familyPhone) + ". IPA shares nothing by itself — you pick one memory or task and tap Share.");
        LinearLayout familyRow = pairRow(); Button pickFamily = button("Pick a trusted contact"); pickFamily.setOnClickListener(v -> { try { Intent pick = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI); startActivityForResult(pick, FAMILY_PICK_REQUEST); } catch (Exception error) { toast("Contacts could not be opened."); } }); Button shareFamily = button("Share one memory"); shareFamily.setOnClickListener(v -> shareOneMemoryWithFamily()); addToPairRow(familyRow, pickFamily, shareFamily); content.addView(familyRow, match());
        addSectionHeading("Battery and data");
        int batteryLevel = -1;
        try { batteryLevel = getSystemService(BatteryManager.class).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY); } catch (Exception ignored) { }
        card("Battery", "Battery now: " + (batteryLevel < 0 ? "unknown" : batteryLevel + "%") + ". IPA does not manage your battery silently — the button below opens Android's battery saver settings, where you turn it on.");
        Button batterySaver = button("Open battery saver settings"); batterySaver.setOnClickListener(v -> { try { startActivity(new Intent(android.provider.Settings.ACTION_BATTERY_SAVER_SETTINGS)); } catch (Exception error) { toast("Battery settings could not be opened."); } }); content.addView(batterySaver, match());
        card("Data saver", "IPA does not manage your mobile data silently — the button below opens Android's data settings.");
        Button dataSaver = button("Open data settings"); dataSaver.setOnClickListener(v -> { try { startActivity(new Intent(android.provider.Settings.ACTION_DATA_USAGE_SETTINGS)); } catch (Exception error) { toast("Data settings could not be opened."); } }); content.addView(dataSaver, match());
        addSectionHeading("Weekly backup");
        card("Weekly backup", "Back up once a week. The reminder below adds a \"Weekly backup\" task that pops up in 7 days; the button next to it saves a backup file now (same as Save a copy above).");
        LinearLayout backupRow = pairRow(); Button weeklyReminder = button("Remind me weekly to back up"); weeklyReminder.setOnClickListener(v -> { try { long id = store.add("task", "Weekly backup — save a copy of Memory and Tasks", ""); Calendar when = Calendar.getInstance(); when.add(Calendar.DAY_OF_YEAR, 7); setTaskReminder(id, "Weekly backup — save a copy of Memory and Tasks", when.getTimeInMillis()); } catch (Exception error) { toast("The weekly reminder could not be saved."); } }); Button exportNow = button("Save a backup now"); exportNow.setOnClickListener(v -> exportBackup()); addToPairRow(backupRow, weeklyReminder, exportNow); content.addView(backupRow, match());
        addSectionHeading("Find my phone");
        card("Find my phone", "On the laptop web, ringing the phone sends a signal to this app, and this phone plays its ringtone once so you can find it. Test it below. If the laptop cannot reach this phone, nothing rings — IPA says so instead of pretending.");
        Button testRing = button("Test the ring now"); testRing.setOnClickListener(v -> { try { Uri tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE); Ringtone ringtone = RingtoneManager.getRingtone(this, tone); if (ringtone != null) ringtone.play(); else toast("No ringtone is set on this phone."); } catch (Exception error) { toast("The ringtone could not be played."); } }); content.addView(testRing, match());
        addSectionHeading("Home-screen widget");
        card("Home-screen widget", "The IPA widget already shows your first task and a Talk to IPA button — add it from your home screen like any widget. On some phones you can also put a widget on the lock screen; Android decides that, not IPA.");
        if (IpaIr.hasIrEmitter(this)) {
            addSectionHeading("Remote");
            card("Remote (this phone has an IR blaster)", "Control a TV, AC, decoder or fan with this phone's IR blaster. Codes are common NEC patterns and may need adjusting for your brand.");
            Button openRemote = button("Open Remote"); openRemote.setOnClickListener(v -> showPage("Remote")); content.addView(openRemote, match());
        }
    }

    // Family sharing (idea 45): pick ONE memory, share it by explicit tap
    // only, through the system share sheet. Nothing automatic.
    private void shareOneMemoryWithFamily() {
        String familyPhone = preferences.getString("familyPhone", "");
        if (familyPhone.isBlank()) { toast("Pick a trusted contact first."); return; }
        List<String> memories = store.list("memory");
        if (memories.isEmpty()) { toast("No memories saved yet to share."); return; }
        String[] titles = new String[memories.size()];
        for (int i = 0; i < memories.size(); i++) { String[] parts = memories.get(i).split("\\|", 4); titles[i] = parts.length > 1 ? parts[1] : "Memory"; }
        new AlertDialog.Builder(this).setTitle("Share one memory").setMessage("Only the memory you pick is shared, once, through the share sheet. Nothing else is sent.").setItems(titles, (dialog, which) -> {
            String[] parts = memories.get(which).split("\\|", 4);
            String text = (parts.length > 1 ? parts[1] : "Memory") + "\n" + (parts.length > 2 ? parts[2] : "");
            Intent share = new Intent(Intent.ACTION_SEND); share.setType("text/plain"); share.putExtra(Intent.EXTRA_TEXT, text);
            try { startActivity(Intent.createChooser(share, "Share this memory")); } catch (Exception error) { toast("Sharing could not be opened."); }
        }).setNegativeButton("Cancel", null).show();
    }

    // Remote screen (ideas 48-56) — only reachable when this phone has an
    // IR blaster. MainActivity checks hasIrEmitter() before showing any
    // IR entry, so the A03 never sees this screen.
    private void showRemote() {
        if (!IpaIr.hasIrEmitter(this)) { toast("This phone has no IR blaster, so there is no Remote screen on it."); showPage("Settings"); return; }
        title("Remote", "Your phone is the remote. Codes are common NEC patterns — they may need adjusting for your brand.");
        card("TV", "Power, volume and channel. If a button does nothing, your TV uses a different code — enter it under \"Learn a button\" below.");
        LinearLayout tvRow = pairRow(); Button tvPower = button("TV power"); tvPower.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.tvPower()) ? "TV power sent." : "This phone could not send the TV signal.")); Button tvVolUp = button("Volume up"); tvVolUp.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.tvVolUp()) ? "Volume up sent." : "Signal not sent.")); addToPairRow(tvRow, tvPower, tvVolUp); content.addView(tvRow, match());
        LinearLayout tvRow2 = pairRow(); Button tvVolDown = button("Volume down"); tvVolDown.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.tvVolDown()) ? "Volume down sent." : "Signal not sent.")); Button tvChUp = button("Channel up"); tvChUp.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.tvChUp()) ? "Channel up sent." : "Signal not sent.")); addToPairRow(tvRow2, tvVolDown, tvChUp); content.addView(tvRow2, match());
        Button tvChDown = button("Channel down"); tvChDown.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.tvChDown()) ? "Channel down sent." : "Signal not sent.")); content.addView(tvChDown, match());
        card("AC", "Power, temperature up/down and fan. One tap changes the temperature by one degree — there is no exact-temperature button.");
        LinearLayout acRow = pairRow(); Button acPower = button("AC power"); acPower.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.acPower()) ? "AC power sent." : "Signal not sent.")); Button acTempUp = button("Warmer"); acTempUp.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.acTempUp()) ? "Warmer sent." : "Signal not sent.")); addToPairRow(acRow, acPower, acTempUp); content.addView(acRow, match());
        LinearLayout acRow2 = pairRow(); Button acTempDown = button("Cooler"); acTempDown.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.acTempDown()) ? "Cooler sent." : "Signal not sent.")); Button acFan = button("AC fan"); acFan.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.acFan()) ? "AC fan sent." : "Signal not sent.")); addToPairRow(acRow2, acTempDown, acFan); content.addView(acRow2, match());
        card("Decoder", "Power, channel and volume.");
        LinearLayout decRow = pairRow(); Button decPower = button("Decoder power"); decPower.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.decoderPower()) ? "Decoder power sent." : "Signal not sent.")); Button decChUp = button("Channel up"); decChUp.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.decoderChUp()) ? "Channel up sent." : "Signal not sent.")); addToPairRow(decRow, decPower, decChUp); content.addView(decRow, match());
        LinearLayout decRow2 = pairRow(); Button decVolUp = button("Volume up"); decVolUp.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.decoderVolUp()) ? "Volume up sent." : "Signal not sent.")); Button decVolDown = button("Volume down"); decVolDown.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.decoderVolDown()) ? "Volume down sent." : "Signal not sent.")); addToPairRow(decRow2, decVolUp, decVolDown); content.addView(decRow2, match());
        card("Fan", "Power and speed.");
        LinearLayout fanRow = pairRow(); Button fanPower = button("Fan power"); fanPower.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.fanPower()) ? "Fan power sent." : "Signal not sent.")); Button fanSpeed = button("Fan speed"); fanSpeed.setOnClickListener(v -> toast(IpaIr.transmit(this, IpaIr.fanSpeed()) ? "Fan speed sent." : "Signal not sent.")); addToPairRow(fanRow, fanPower, fanSpeed); content.addView(fanRow, match());
        card("Home mode", "One tap sends TV + AC + fan power, one after the other.");
        Button homeMode = button("Home mode — TV + AC + fan"); homeMode.setOnClickListener(v -> { worker.execute(() -> { IpaIr.homeMode(MainActivity.this); runOnUiThread(() -> toast("Home mode sent: TV, AC and fan power.")); }); }); content.addView(homeMode, match());
        addSectionHeading("Saved remotes");
        String savedDevices = preferences.getString("ir_devices", "");
        card("Saved devices", savedDevices.isBlank() ? "No devices saved yet. Name a device below and it is remembered here with its last buttons." : savedDevices.replace("\n", "\n· "));
        EditText deviceName = field("Device name, e.g. Living room TV"); content.addView(deviceName, match());
        Button saveDevice = button("Save this device"); saveDevice.setOnClickListener(v -> { String name = deviceName.getText().toString().trim(); if (name.isEmpty()) { toast("Type a device name first."); return; } String saved = preferences.getString("ir_devices", ""); preferences.edit().putString("ir_devices", saved.isBlank() ? name : saved + "\n" + name).apply(); toast("Device saved: " + name + "."); showPage("Remote"); }); content.addView(saveDevice, match());
        addSectionHeading("Turn off later (timer)");
        card("IR timer", "Turns a device off after the minutes you pick. It sends the power signal once — power toggles, so this only turns the device off when it is on.");
        Spinner timerDevice = new Spinner(this); timerDevice.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, new String[]{"TV", "AC", "Decoder", "Fan"})); content.addView(timerDevice, match());
        EditText timerMinutes = field("Minutes, e.g. 30"); content.addView(timerMinutes, match());
        Button setTimer = button("Set the timer"); setTimer.setOnClickListener(v -> { int minutes; try { minutes = Integer.parseInt(timerMinutes.getText().toString().trim()); } catch (NumberFormatException error) { toast("Type the minutes as a number, e.g. 30."); return; } if (minutes <= 0) { toast("Type more than zero minutes."); return; } String[] devices = {"tv", "ac", "decoder", "fan"}; IpaIrTimerReceiver.scheduleOff(this, devices[timerDevice.getSelectedItemPosition()], System.currentTimeMillis() + minutes * 60L * 1000L); toast("Timer set: " + timerDevice.getSelectedItem().toString() + " turns off in " + minutes + " minutes."); }); content.addView(setTimer, match());
        addSectionHeading("Learn a button");
        card("Learn a button", "Pointing your remote at this phone cannot teach IPA the code — Android has no IR receiver API. Enter the code by hand instead (address:command in hex, e.g. 04:08), and IPA sends it with the NEC pattern.");
        EditText learnCode = field("Code, e.g. 04:08"); content.addView(learnCode, match());
        Button learnSend = button("Send this code"); learnSend.setOnClickListener(v -> { int[] pattern = IpaIr.learnPattern(learnCode.getText().toString()); if (pattern == null) { toast("That code could not be read. Use address:command in hex, e.g. 04:08."); return; } preferences.edit().putString("ir_learned", learnCode.getText().toString().trim()).apply(); toast(IpaIr.transmit(this, pattern) ? "Code sent and saved." : "Signal not sent."); }); content.addView(learnSend, match());
        Button backToSettings = button("Back to Settings"); backToSettings.setOnClickListener(v -> showPage("Settings")); content.addView(backToSettings, match());
    }

    // Batch 4 (items 34, 35, 37): emergency contact, guest mode, monthly PDF.
    private void addBatch4SafetySection() {
        addSectionHeading("Safety");
        String emergencyName = preferences.getString("emergencyName", "");
        String emergencyPhone = preferences.getString("emergencyPhone", "");
        card("Emergency contact", emergencyPhone.isBlank() ? "No emergency contact yet. Pick someone you trust — the button only opens a message for you to send, or the dialer to call. IPA never sends anything by itself." : "Emergency contact: " + (emergencyName.isBlank() ? emergencyPhone : emergencyName + " · " + emergencyPhone) + ". The button only opens a message for you to send, or the dialer to call.");
        LinearLayout emergencyRow = pairRow(); Button pickEmergency = button("Choose emergency contact"); pickEmergency.setOnClickListener(v -> { try { Intent pick = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI); startActivityForResult(pick, EMERGENCY_PICK_REQUEST); } catch (Exception error) { toast("Contacts could not be opened."); } }); Button clearEmergency = button("Remove contact"); clearEmergency.setOnClickListener(v -> { preferences.edit().remove("emergencyName").remove("emergencyPhone").apply(); toast("Emergency contact removed."); showPage("Settings"); }); addToPairRow(emergencyRow, pickEmergency, clearEmergency); content.addView(emergencyRow, match());
        card("Guest mode", IpaBatch4.isGuestMode(preferences) ? "Guest mode is ON. Memory, Tasks and My life are hidden from anyone holding this phone." : "Guest mode is off. Turn it on before handing the phone to someone else — Memory, Tasks and My life are hidden. It hides things, it does not lock the phone.");
        Button guestToggle = button(IpaBatch4.isGuestMode(preferences) ? "Turn Guest mode off" : "Turn Guest mode on");
        guestToggle.setOnClickListener(v -> { if (IpaBatch4.isGuestMode(preferences)) askGuestCode(); else turnGuestModeOn(); });
        content.addView(guestToggle, match());
        card("Monthly report (PDF)", "Memories, tasks, money and health as one simple PDF for the month. Made on this phone, saved where you choose.");
        Button report = button("Save monthly report (PDF)"); report.setOnClickListener(v -> { try { Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT); intent.addCategory(Intent.CATEGORY_OPENABLE); intent.setType("application/pdf"); intent.putExtra(Intent.EXTRA_TITLE, "ipa-report-" + new SimpleDateFormat("yyyyMM", Locale.US).format(new Date()) + ".pdf"); startActivityForResult(intent, PDF_REQUEST); } catch (Exception error) { toast("Your phone could not open the file picker."); } }); content.addView(report, match());
    }

    private void turnGuestModeOn() {
        if (!IpaBatch4.guestCodeSet(preferences)) {
            EditText code = field("Set a 4-digit code to turn Guest mode off"); code.setInputType(18);
            new AlertDialog.Builder(this).setTitle("Guest mode code").setMessage("Set a 4-digit code. You need it to turn Guest mode off again.").setView(code)
                .setPositiveButton("Turn Guest mode on", (dialog, which) -> { String value = code.getText().toString().trim(); if (value.length() != 4) { toast("The code must be 4 digits."); return; } preferences.edit().putString("guestCode", value).putBoolean("guestMode", true).apply(); toast("Guest mode is on."); showPage("Settings"); })
                .setNegativeButton("Cancel", null).show();
            return;
        }
        preferences.edit().putBoolean("guestMode", true).apply(); toast("Guest mode is on."); showPage("Settings");
    }

    private void askGuestCode() {
        EditText code = field("4-digit Guest mode code"); code.setInputType(18);
        new AlertDialog.Builder(this).setTitle("Turn Guest mode off").setMessage("Type the 4-digit code you set.").setView(code)
            .setPositiveButton("Turn off", (dialog, which) -> { if (code.getText().toString().trim().equals(preferences.getString("guestCode", ""))) { preferences.edit().putBoolean("guestMode", false).apply(); toast("Guest mode is off."); showPage("Settings"); } else toast("That code is not right."); })
            .setNegativeButton("Cancel", null).show();
    }

    // Backup section (shown in Simple and Advanced): save a copy of Memory
    // and Tasks, or load one back.
    private void addBackupSection() {
        addSectionHeading("Save a copy (backup)");
        card("Save a copy of Memory and Tasks", "Save everything as one file, then load it back on this phone or a new phone. The file is plain text, not locked — keep it somewhere safe.");
        LinearLayout row = pairRow(); Button export = button("Save a backup file"); export.setOnClickListener(v -> exportBackup()); Button importButton = button("Load a backup file"); importButton.setOnClickListener(v -> importBackup()); addToPairRow(row, export, importButton); content.addView(row, match());
    }

    // Model settings (Advanced only): where the model comes from, which one,
    // and the secret key. Plain words: "secret key", not "API key";
    // "where the model lives", not "endpoint".
    private void addModelSection() {
        addSectionHeading("Model");
        Button chooseModel = button("Choose a model"); chooseModel.setOnClickListener(v -> showPage("Models")); content.addView(chooseModel, match());
        Button voiceSettings = button("Voice settings"); voiceSettings.setOnClickListener(v -> showPage("Voice")); content.addView(voiceSettings, match());
        Spinner provider = new Spinner(this); String[] providerLabels = {"Ollama · on this phone or laptop", "OpenAI (online)", "Google Gemini (online)", "OpenRouter (online)", "DeepSeek (online)", "Run directly on this phone (GGUF, first try)"}; provider.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, providerLabels)); String[] providerKeys = {"ollama", "openai", "gemini", "openrouter", "deepseek", "direct"}; String savedProvider = preferences.getString("provider", "ollama"); provider.setSelection(java.util.Arrays.asList(providerKeys).indexOf(savedProvider)); content.addView(provider, match());
        AutoCompleteTextView endpoint = new AutoCompleteTextView(this); endpoint.setSingleLine(true); endpoint.setHint("Where the model lives · leave blank for the usual one"); endpoint.setText(preferences.getString("endpoint", "http://127.0.0.1:11434")); content.addView(endpoint, match());
        AutoCompleteTextView model = new AutoCompleteTextView(this); model.setSingleLine(true); model.setThreshold(0); model.setHint("Pick a model from the list below"); model.setText(preferences.getString("model", "qwen3:4b")); content.addView(model, match());
        EditText apiKey = field("Secret key · kept locked on this phone"); apiKey.setInputType(129); content.addView(apiKey, match());
        provider.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() { public void onNothingSelected(android.widget.AdapterView<?> parent) { } public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) { cloudConsentVisible(providerKeys[position]); if (position == 0 && endpoint.getText().toString().isBlank()) endpoint.setText("http://127.0.0.1:11434"); else if (position != 0 && endpoint.getText().toString().equals("http://127.0.0.1:11434")) endpoint.setText(""); } });
        Button discover = button("Find models"); discover.setOnClickListener(v -> { String key = selectedProviderKey(provider, providerKeys); if (key != null) discoverModels(key, endpoint.getText().toString().trim(), apiKey.getText().toString().trim(), model); }); content.addView(discover, match());
        card("Google AI Edge Gallery", "Models inside the Google AI Edge Gallery app can't be used here yet — use Ollama models instead.");
        card("Run a model directly (first try — not verified yet)", "IPA can try to load a GGUF file straight from this phone, with no Ollama. First target: Qwen3-1.7B. This has NOT been verified to build or run yet — if it fails, IPA falls back to Ollama and says so. The plan is in docs/IPA-PHASE6-DIRECT-GGUF.md.");
        Button pickGguf = button("Pick a GGUF file"); pickGguf.setOnClickListener(v -> pickGgufFile()); content.addView(pickGguf, match());
        Button useDirect = button("Run directly (first try) — Qwen3-1.7B"); useDirect.setOnClickListener(v -> { preferences.edit().putString("provider", "direct").putString("model", "qwen3-1.7b").apply(); toast("Direct model chosen. Ask IPA — if it cannot open, IPA falls back to Ollama."); showPage("Ask"); }); content.addView(useDirect, match());
        Button findLocal = button("Find models on this phone"); findLocal.setOnClickListener(v -> discoverOllamaModels(endpoint.getText().toString().trim(), model)); content.addView(findLocal, match());
        Button test = button("Check this model works"); test.setOnClickListener(v -> { String key = selectedProviderKey(provider, providerKeys); if (key != null) testConfiguredModel(key, endpoint.getText().toString().trim(), model.getText().toString().trim(), apiKey.getText().toString().trim()); }); content.addView(test, match());
        Button save = button("Save this model"); save.setOnClickListener(v -> { String p = selectedProviderKey(provider, providerKeys); if (p == null) return; String value = endpoint.getText().toString().trim(); if ("deepseek".equals(p) && value.isBlank()) value = "https://api.deepseek.com/v1"; if ("direct".equals(p) && model.getText().toString().trim().isBlank()) model.setText("qwen3-1.7b"); if ("ollama".equals(p) && !isAllowedOllamaAddress(value)) { toast("For Ollama use this phone, the laptop over USB, Tailscale or your home network, or a secure HTTPS address."); return; } try { SharedPreferences.Editor edit = preferences.edit().putString("provider", p).putString("endpoint", value.isBlank() && "ollama".equals(p) ? "http://127.0.0.1:11434" : value).putString("model", model.getText().toString().trim()); if (!apiKey.getText().toString().isBlank()) edit.putString("providerKey", encryptSecret(apiKey.getText().toString().trim())); edit.apply(); toast("Model settings saved securely on this phone."); showPage("Settings"); } catch (Exception error) { toast("The secret key could not be locked away, so settings were not saved."); } }); content.addView(save, match());
        card("Privacy", "Your secret keys are locked on this phone. Online models are used only when you allow a message. Models on this phone or the laptop stay on your devices.");
    }

    private String selectedProviderKey(Spinner provider, String[] providerKeys) {
        int position = provider.getSelectedItemPosition();
        if (position < 0 || position >= providerKeys.length) { toast("Pick where the model comes from first."); return null; }
        return providerKeys[position];
    }

    private void cloudConsentVisible(String provider) { if (cloudConsent != null) { cloudConsent.setVisibility("ollama".equals(provider) ? View.GONE : View.VISIBLE); cloudConsent.setChecked(false); } }

    private String providerKey(String entered) throws Exception { return entered == null || entered.isBlank() ? decryptSecret(preferences.getString("providerKey", "")) : entered; }

    // Ollama may live on this phone (127.0.0.1), the laptop over USB (127.0.0.1:11435),
    // the laptop over Tailscale (100.x.x.x) or the home network (10/172.16-31/192.168.x.x),
    // or a secure HTTPS address. Public plain-HTTP addresses are still refused.
    private boolean isAllowedOllamaAddress(String value) {
        if (value == null || value.isBlank()) return true;
        if (value.startsWith("https://")) return true;
        if (value.startsWith("http://127.0.0.1:") || value.startsWith("http://localhost:")) return true;
        if (value.startsWith("http://10.") || value.startsWith("http://192.168.") || value.startsWith("http://100.")) return true;
        return value.matches("http://172\\.(1[6-9]|2[0-9]|3[0-1])\\..*");
    }

    // Phase 2 model picker: one simple screen. Find → Pick → Say hello → Use this model.
    // Discovery uses only verified endpoints: Ollama GET /api/tags, OpenAI/Gemini/OpenRouter GET /models.
    // Google AI Edge Gallery has no public API, so its models are not listed here (see the card below).
    private void showModelPicker() {
        title("Choose a model", "Find a model, pick one, say hello to test it, then use it.");
        card("Using now", preferences.getString("provider", "ollama") + " · " + preferences.getString("model", "qwen3:4b") + "\n" + preferences.getString("endpoint", "http://127.0.0.1:11434"));
        card("On this phone", "Models running on this phone with Ollama.");
        Button findPhone = button("Find models on this phone"); findPhone.setOnClickListener(v -> discoverPickerModels("ollama", "http://127.0.0.1:11434")); content.addView(findPhone, match());
        card("On the laptop", "Models on your laptop. USB link first, or the laptop address you saved in Settings.");
        Button findUsb = button("Find models on the laptop (USB)"); findUsb.setOnClickListener(v -> discoverPickerModels("ollama", "http://127.0.0.1:11435")); content.addView(findUsb, match());
        Button findSaved = button("Find models at the saved laptop address"); findSaved.setOnClickListener(v -> { String saved = preferences.getString("endpoint", ""); if (saved.isBlank() || saved.startsWith("http://127.0.0.1:11434") || saved.startsWith("http://localhost:11434")) { toast("Save the laptop address in Settings first."); return; } discoverPickerModels("ollama", saved); }); content.addView(findSaved, match());
        card("Online", "Models on the internet. OpenAI and Gemini need a secret key. OpenRouter lists models without a key — you only need a key to chat.");
        Button findOpenAi = button("Find OpenAI models"); findOpenAi.setOnClickListener(v -> discoverPickerModels("openai", "")); content.addView(findOpenAi, match());
        Button findGemini = button("Find Gemini models"); findGemini.setOnClickListener(v -> discoverPickerModels("gemini", "")); content.addView(findGemini, match());
        Button findOpenRouter = button("Find OpenRouter models"); findOpenRouter.setOnClickListener(v -> discoverPickerModels("openrouter", "")); content.addView(findOpenRouter, match());
        Button findDeepSeek = button("Find DeepSeek models"); findDeepSeek.setOnClickListener(v -> discoverPickerModels("deepseek", "")); content.addView(findDeepSeek, match());
        card("Google AI Edge Gallery", "Models inside the Google AI Edge Gallery app can't be used here yet — use Ollama models instead.");
        card("Run a model directly (first try — not verified yet)", "IPA can try to load a GGUF file straight from this phone, with no Ollama. First target: Qwen3-1.7B. This has NOT been verified to build or run yet — if it fails, IPA falls back to Ollama and says so.");
        Button pickGgufSettings = button("Pick a GGUF file"); pickGgufSettings.setOnClickListener(v -> pickGgufFile()); content.addView(pickGgufSettings, match());
        pickerStatus = body("Tap Find above, then pick a model from the list.", MUTED); content.addView(pickerStatus, match());
        pickerResults = new LinearLayout(this); pickerResults.setOrientation(LinearLayout.VERTICAL); content.addView(pickerResults, match());
        Button sayHello = button("Say hello"); sayHello.setOnClickListener(v -> testPickedModel()); content.addView(sayHello, match());
        Button use = button("Use this model"); use.setOnClickListener(v -> { if (pickerModel == null || pickerModel.isBlank()) { toast("Pick a model first."); return; } preferences.edit().putString("provider", pickerProvider).putString("endpoint", pickerEndpoint).putString("model", pickerModel).apply(); toast("Now using " + pickerModel + "."); showPage("Ask"); }); content.addView(use, match());
        Button back = button("Back to Settings"); back.setOnClickListener(v -> showPage("Settings")); content.addView(back, match());
    }

    private void discoverPickerModels(String provider, String endpoint) {
        pickerStatus.setText("Looking for models…");
        worker.execute(() -> {
            List<String> names = new ArrayList<>();
            try {
                if ("ollama".equals(provider)) {
                    HttpURLConnection connection = (HttpURLConnection) new URL(endpoint.replaceAll("/+$", "") + "/api/tags").openConnection(); connection.setConnectTimeout(3000); connection.setReadTimeout(8000);
                    JSONArray models = new JSONObject(new String(connection.getInputStream().readAllBytes(), StandardCharsets.UTF_8)).optJSONArray("models"); if (models != null) for (int i = 0; i < models.length(); i++) names.add(models.getJSONObject(i).optString("name", "")); connection.disconnect();
                } else {
                    boolean gemini = "gemini".equals(provider); boolean openrouter = "openrouter".equals(provider); boolean deepseek = "deepseek".equals(provider);
                    String base = gemini ? "https://generativelanguage.googleapis.com/v1beta" : openrouter ? "https://openrouter.ai/api/v1" : deepseek ? "https://api.deepseek.com/v1" : "https://api.openai.com/v1";
                    String key = decryptSecret(preferences.getString("providerKey", ""));
                    HttpURLConnection connection = (HttpURLConnection) new URL(base + "/models").openConnection(); connection.setConnectTimeout(6000); connection.setReadTimeout(15000);
                    if (!key.isBlank()) connection.setRequestProperty(gemini ? "x-goog-api-key" : "Authorization", gemini ? key : "Bearer " + key);
                    JSONObject response = readResponse(connection); JSONArray entries = response.optJSONArray(gemini ? "models" : "data"); if (entries != null) for (int i = 0; i < entries.length(); i++) { String name = entries.getJSONObject(i).optString("id", entries.getJSONObject(i).optString("name", "")).replaceFirst("^models/", ""); if (!name.isBlank()) names.add(name); }
                }
            } catch (Exception error) { names.clear(); }
            List<String> found = names;
            runOnUiThread(() -> {
                if (pickerResults == null || pickerStatus == null) return;
                pickerResults.removeAllViews();
                if (found.isEmpty()) { pickerStatus.setText("No models found. Check the model is running and the address is right."); return; }
                pickerStatus.setText(found.size() + " models found. Pick one.");
                for (String name : found) { Button pick = button(name); pick.setOnClickListener(v -> { pickerProvider = provider; pickerEndpoint = endpoint; pickerModel = name; pickerStatus.setText("Picked: " + name + " (" + provider + "). Say hello to test it, or tap Use this model."); }); pickerResults.addView(pick, match()); }
            });
        });
    }

    private void testPickedModel() {
        if (pickerModel == null || pickerModel.isBlank()) { toast("Pick a model first."); return; }
        pickerStatus.setText("Saying hello to " + pickerModel + "…");
        String provider = pickerProvider; String endpoint = pickerEndpoint; String model = pickerModel;
        worker.execute(() -> {
            String reply;
            try {
                String apiKey = decryptSecret(preferences.getString("providerKey", ""));
                if (isCloudProvider(provider) && apiKey.isBlank()) throw new IllegalStateException("Add the secret key in Settings first.");
                reply = chatWithModel(provider, endpoint, model, apiKey, "Say hello in one short sentence.");
            } catch (Exception error) { reply = "Could not reach that model. Check it is running, the address is right, and the secret key is saved."; }
            String message = reply; runOnUiThread(() -> { if (pickerStatus != null) pickerStatus.setText("Model said: " + message); });
        });
    }

    // One real chat request to the picked provider/model, mirroring askIpa's request shapes.
    private String chatWithModel(String provider, String endpoint, String model, String apiKey, String prompt) throws Exception {
        if ("direct".equals(provider)) throw new IllegalStateException("Direct models are loaded in Ask from a GGUF file you pick — the picker test does not load one.");
        if ("deepseek".equals(provider)) {
            String base = endpoint.isBlank() ? "https://api.deepseek.com/v1" : endpoint.replaceAll("/+$", "");
            JSONArray messages = new JSONArray().put(new JSONObject().put("role", "system").put("content", "You are IPA, Ian's concise personal assistant. Answer clearly and honestly.")); messages.put(new JSONObject().put("role", "user").put("content", prompt));
            JSONObject response = readResponse(post(base + "/chat/completions", apiKey, false, new JSONObject().put("model", model).put("messages", messages)));
            JSONArray choices = response.optJSONArray("choices"); return choices == null || choices.length() == 0 ? "The model returned no text." : choices.getJSONObject(0).getJSONObject("message").optString("content", "The model returned no text.");
        } else if ("openai".equals(provider)) {
            String address = endpoint.isBlank() ? "https://api.openai.com/v1/responses" : endpoint; if (!address.endsWith("/responses")) address = address.replaceAll("/+$", "") + "/responses";
            JSONObject response = readResponse(post(address, apiKey, false, new JSONObject().put("model", model).put("input", prompt)));
            String answer = response.optString("output_text", ""); if (answer.isBlank()) { JSONArray outputs = response.optJSONArray("output"); if (outputs != null) for (int i = 0; i < outputs.length(); i++) { JSONArray parts = outputs.getJSONObject(i).optJSONArray("content"); if (parts != null) for (int j = 0; j < parts.length(); j++) if ("output_text".equals(parts.getJSONObject(j).optString("type"))) answer += parts.getJSONObject(j).optString("text", ""); } } return answer.isBlank() ? "The model returned no text." : answer;
        } else if ("gemini".equals(provider)) {
            String base = endpoint.isBlank() ? "https://generativelanguage.googleapis.com/v1beta/models/" : endpoint.replaceAll("/+$", "/models/");
            JSONObject response = readResponse(post(base + model + ":generateContent", apiKey, true, new JSONObject().put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", new JSONArray().put(new JSONObject().put("text", prompt)))))));
            JSONArray candidates = response.optJSONArray("candidates"); return candidates == null || candidates.length() == 0 ? "The model returned no text." : candidates.getJSONObject(0).getJSONObject("content").getJSONArray("parts").getJSONObject(0).optString("text", "The model returned no text.");
        } else if ("openrouter".equals(provider)) {
            String base = endpoint.isBlank() ? "https://openrouter.ai/api/v1" : endpoint.replaceAll("/+$", ""); if (!base.endsWith("/api/v1")) base += "/api/v1";
            JSONArray messages = new JSONArray().put(new JSONObject().put("role", "system").put("content", "You are IPA, Ian's concise personal assistant. Answer clearly and honestly.")); messages.put(new JSONObject().put("role", "user").put("content", prompt));
            JSONObject response = readResponse(post(base + "/chat/completions", apiKey, false, new JSONObject().put("model", model).put("messages", messages)));
            JSONArray choices = response.optJSONArray("choices"); return choices == null || choices.length() == 0 ? "The model returned no text." : choices.getJSONObject(0).getJSONObject("message").optString("content", "The model returned no text.");
        }
        JSONObject response = readResponse(post(endpoint.replaceAll("/+$", "") + "/api/chat", "", false, new JSONObject().put("model", model).put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", prompt))).put("stream", false)));
        return response.getJSONObject("message").optString("content", "The model returned no text.");
    }

    private void discoverModels(String provider, String endpoint, String enteredKey, AutoCompleteTextView model) {
        if ("ollama".equals(provider)) { discoverOllamaModels(endpoint, model); return; }
        worker.execute(() -> {
            try {
                String key = providerKey(enteredKey); if (key.isBlank() && !"openrouter".equals(provider)) throw new IllegalStateException("Add the secret key first.");
                boolean gemini = "gemini".equals(provider); boolean openrouter = "openrouter".equals(provider); boolean deepseek = "deepseek".equals(provider); String base = endpoint.isBlank() ? (gemini ? "https://generativelanguage.googleapis.com/v1beta" : openrouter ? "https://openrouter.ai/api/v1" : deepseek ? "https://api.deepseek.com/v1" : "https://api.openai.com/v1") : endpoint.replaceAll("/+$", "");
                if ((openrouter || deepseek) && !base.endsWith("/api/v1")) base += "/api/v1";
                HttpURLConnection connection = (HttpURLConnection) new URL(base + "/models").openConnection(); connection.setConnectTimeout(6000); connection.setReadTimeout(15000); if (!key.isBlank()) connection.setRequestProperty(gemini ? "x-goog-api-key" : "Authorization", gemini ? key : "Bearer " + key);
                JSONObject response = readResponse(connection); JSONArray entries = response.optJSONArray(gemini ? "models" : "data"); List<String> names = new ArrayList<>();
                if (entries != null) for (int i = 0; i < entries.length(); i++) { JSONObject entry = entries.getJSONObject(i); String name = entry.optString("id", entry.optString("name", "")).replaceFirst("^models/", ""); if (!name.isBlank()) names.add(name); }
                runOnUiThread(() -> { model.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_dropdown_item_1line, names)); model.showDropDown(); toast(names.size() + " models found. Choose one or type a name."); });
            } catch (Exception error) { runOnUiThread(() -> toast("Could not find models. Check the provider, key, and connection.")); }
        });
    }

    private void testConfiguredModel(String provider, String endpoint, String model, String enteredKey) {
        if ("ollama".equals(provider)) { testOllama(endpoint, model); return; }
        worker.execute(() -> {
            String result;
            try {
                String key = providerKey(enteredKey); if (key.isBlank() && !"openrouter".equals(provider)) throw new IllegalStateException("Add the secret key first.");
                boolean gemini = "gemini".equals(provider); boolean openrouter = "openrouter".equals(provider); boolean deepseek = "deepseek".equals(provider); String base = endpoint.isBlank() ? (gemini ? "https://generativelanguage.googleapis.com/v1beta" : openrouter ? "https://openrouter.ai/api/v1" : deepseek ? "https://api.deepseek.com/v1" : "https://api.openai.com/v1") : endpoint.replaceAll("/+$", "");
                if ((openrouter || deepseek) && !base.endsWith("/api/v1")) base += "/api/v1";
                String address = base + "/models";
                HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection(); connection.setConnectTimeout(6000); connection.setReadTimeout(15000); if (!key.isBlank()) connection.setRequestProperty(gemini ? "x-goog-api-key" : "Authorization", gemini ? key : "Bearer " + key);
                int code = connection.getResponseCode(); if (code < 200 || code >= 300) throw new IllegalStateException("Provider returned " + code);
                result = "Provider connection works" + (model.isBlank() ? "." : ". Model name: " + model); connection.disconnect();
            } catch (Exception error) { result = "Could not connect. Check the model, secret key, and address."; }
            String message = result; runOnUiThread(() -> toast(message));
        });
    }

    private HttpURLConnection post(String address, String key, boolean gemini, JSONObject payload) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection(); connection.setRequestMethod("POST"); connection.setConnectTimeout(6000); connection.setReadTimeout(60000); connection.setDoOutput(true); connection.setRequestProperty("Content-Type", "application/json");
        if (key != null && !key.isBlank() && !gemini) connection.setRequestProperty("Authorization", "Bearer " + key); if (gemini && key != null && !key.isBlank()) connection.setRequestProperty("x-goog-api-key", key);
        try (OutputStream out = connection.getOutputStream()) { out.write(payload.toString().getBytes(StandardCharsets.UTF_8)); } return connection;
    }

    private JSONObject readResponse(HttpURLConnection connection) throws Exception { int status = connection.getResponseCode(); java.io.InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream(); byte[] bytes = stream.readAllBytes(); connection.disconnect(); if (status < 200 || status >= 300) throw new IllegalStateException("Model provider request failed (" + status + ")."); return new JSONObject(new String(bytes, StandardCharsets.UTF_8)); }

    private SecretKey secretKey() throws Exception { KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore"); keyStore.load(null); if (keyStore.containsAlias("ipa.provider.key.v1")) return (SecretKey) keyStore.getKey("ipa.provider.key.v1", null); KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); generator.init(new KeyGenParameterSpec.Builder("ipa.provider.key.v1", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build()); return generator.generateKey(); }
    private String encryptSecret(String value) throws Exception { Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, secretKey()); byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)); ByteBuffer bytes = ByteBuffer.allocate(cipher.getIV().length + encrypted.length).put(cipher.getIV()).put(encrypted); return Base64.encodeToString(bytes.array(), Base64.NO_WRAP); }
    private String decryptSecret(String value) throws Exception { if (value == null || value.isBlank()) return ""; byte[] bytes = Base64.decode(value, Base64.NO_WRAP); ByteBuffer buffer = ByteBuffer.wrap(bytes); byte[] iv = new byte[12]; buffer.get(iv); byte[] encrypted = new byte[buffer.remaining()]; buffer.get(encrypted); Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(128, iv)); return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8); }

    // One voice helper for every spoken reply: a clear message when speech
    // output is not ready, instead of failing silently.
    private void speakOut(String text, String utteranceId) {
        if (textToSpeech == null || !ttsReady) { toast("Speech output is not ready on this phone. Check Android's text-to-speech settings."); return; }
        textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId);
    }

    private void startVoice() {
        if (!ipaAllows("vision.status.read")) { askIpaLevel("interactive", "voice input", this::startVoice); return; }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { toast("No speech recognition service is available on this phone."); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, VOICE_PERMISSION); return; }
        launchVoiceInput();
    }

    private void launchVoiceInput() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH); intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM); intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-KE"); intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        try { startActivityForResult(intent, VOICE_REQUEST); } catch (Exception e) { toast("No speech recognition service is available on this phone."); }
    }

    private void toggleContinuousVoice() {
        if (continuousListening) { stopContinuousVoice(); return; }
        if (!ipaAllows("vision.status.read")) { askIpaLevel("interactive", "continuous voice", this::toggleContinuousVoice); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, CONTINUOUS_VOICE_PERMISSION); return; }
        beginContinuousVoice();
    }

    private void syncContinuousButton() { if (continuousButton != null) continuousButton.setText(continuousListening ? "Continuous: On · Stop" : "Continuous"); }

    private void beginContinuousVoice() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { toast("No Android speech-recognition service is available."); return; }
        try {
            continuousListening = true; syncContinuousButton();
            continuousRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            continuousRecognizer.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle params) { avatar("Listening"); }
                public void onBeginningOfSpeech() { avatar("Listening"); }
                public void onRmsChanged(float rmsdB) { }
                public void onBufferReceived(byte[] buffer) { }
                public void onEndOfSpeech() { avatar("Thinking"); }
                public void onError(int error) { if (!continuousListening) return; if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) { restartContinuousVoice(); return; } if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) { stopContinuousVoice(); toast("Microphone permission is needed for continuous voice. Allow it in Android settings."); return; } stopContinuousVoice(); toast(voiceErrorMessage(error)); }

    // Simple-English voice errors: say what happened and what to do, in one line.
    private String voiceErrorMessage(int error) {
        if (error == SpeechRecognizer.ERROR_NETWORK) return "Voice needs internet right now. Check the connection, or type instead.";
        if (error == SpeechRecognizer.ERROR_SERVER) return "The voice service did not answer. Try again in a bit.";
        if (error == SpeechRecognizer.ERROR_AUDIO) return "The microphone could not be heard. Try again.";
        if (error == SpeechRecognizer.ERROR_CLIENT) return "Voice input stopped. Tap Continuous to try again.";
        return "Voice input stopped. Tap Continuous to try again.";
    }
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
        if (textToSpeech != null) textToSpeech.stop(); syncContinuousButton(); avatar("Idle");
    }

    private void speakContinuousReply(String answer, boolean resume) {
        if (textToSpeech == null || !ttsReady) { continuousProcessing = false; toast("Speech output is not ready, so the reply was not spoken. It is in the chat above."); if (resume) restartContinuousVoice(); else stopContinuousVoice(); return; }
        if (!resume) { stopContinuousVoice(); toast("Cloud reply complete. Approve the next message before sending it."); return; }
        textToSpeech.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
            @Override public void onStart(String id) { runOnUiThread(() -> avatar("Speaking")); }
            @Override public void onDone(String id) { runOnUiThread(() -> { continuousProcessing = false; if (continuousListening) beginContinuousVoice(); }); }
            @Override public void onError(String id) { runOnUiThread(() -> { continuousProcessing = false; if (continuousListening) beginContinuousVoice(); }); }
        });
        textToSpeech.speak(answer, TextToSpeech.QUEUE_FLUSH, null, "ipa-continuous-reply");
    }

    private void showPairedBluetooth() {
        if (!ipaAllows("game.status.read")) { askIpaLevel("apps", "Bluetooth devices", this::showPairedBluetooth); return; }
        if (android.os.Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, BLUETOOTH_PERMISSION); return; }
        try {
            BluetoothManager manager = getSystemService(BluetoothManager.class); BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null || !adapter.isEnabled()) { toast("Turn Bluetooth on in Android settings first."); return; }
            java.util.Set<android.bluetooth.BluetoothDevice> devices = adapter.getBondedDevices();
            List<String> names = new ArrayList<>(); for (android.bluetooth.BluetoothDevice device : devices) { String name = device.getName(); names.add(name == null || name.isBlank() ? "Bluetooth device" : name); }
            showPage("Test"); card("Paired devices", names.isEmpty() ? "No paired devices were reported." : String.join(" · ", names));
        } catch (SecurityException error) { toast("Android did not grant Bluetooth device access."); }
    }

    // Face avatar (Ian's own face, from his photo) or the beaver. Default is
    // Ian's face. The animated video (res/raw/ipa_face_avatar.mp4) plays on
    // Home/Ask when the face is chosen; the still picture is the fallback.
    // Tapping the avatar opens Ian's CV site in the browser.
    private static final String CV_URL = "https://muse.ai/s/ian-morgan-mwende-cv-xrxn6xwwcxicmx0d/Z6W4CvXmlwyCev_w24m00F89vMYxsOy-gONUkSYDuQY";
    private void openCvSite() { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(CV_URL))); preferences.edit().putBoolean("cvHintSeen", true).apply(); } catch (Exception error) { toast("The CV site could not be opened."); } }
    private void makeAvatarOpenCv(android.view.View portrait) { if (portrait == null) return; portrait.setClickable(true); portrait.setOnClickListener(v -> openCvSite()); portrait.setOnLongClickListener(v -> { avatarLongPressMenu(); return true; }); }

    // Gold border around the avatar in Nyumbani; plain dark edge elsewhere.
    private GradientDrawable avatarBackground() { GradientDrawable d = background(Color.BLACK, 16); if ("nyumbani".equals(currentTheme)) d.setStroke(dp(3), MINT); return d; }

    // Long press on the avatar: the quick actions that used to sit on Home.
    private void avatarLongPressMenu() {
        new AlertDialog.Builder(this).setTitle("Quick actions").setItems(new String[]{"Remember this", "Remind me", "Call or text someone"}, (dialog, which) -> { if (which == 0) quickRemember(); else if (which == 1) quickRemind(); else quickCallOrText(); }).setNegativeButton("Cancel", null).show();
    }
    private int avatarDrawable() { return "beaver".equals(preferences.getString("avatarStyle", "face")) ? R.drawable.ipa_avatar : R.drawable.ipa_face_avatar; }
    private boolean avatarIsFace() { return !"beaver".equals(preferences.getString("avatarStyle", "face")); }
    private void avatar(String state) {
        TextView indicator = (TextView) findViewWithTag("ipa-avatar-state");
        if (indicator == null) return;
        if (!"Idle".equals(state)) stopAvatarIdle();
        indicator.setText("IPA · " + state);
        android.view.View portrait = findViewWithTag("ipa-avatar-image");
        if (portrait != null) {
            portrait.animate().cancel();
            if ("Listening".equals(state) || "Thinking".equals(state) || "Speaking".equals(state)) portrait.animate().scaleX(1.06f).scaleY(1.06f).setDuration(380).withEndAction(() -> portrait.animate().scaleX(1f).scaleY(1f).setDuration(420).start()).start();
            if (portrait instanceof ImageView) { if ("Warning".equals(state)) ((ImageView) portrait).setColorFilter(Color.rgb(255, 192, 110), android.graphics.PorterDuff.Mode.SRC_ATOP); else ((ImageView) portrait).clearColorFilter(); }
        }
    }

    // Living avatar (item 18): the beaver waves hello when a screen opens
    // (a small tilt one way and back) and blinks every few seconds while
    // IPA is idle. Listening / thinking / speaking states stop the idle
    // motion and use the bigger pulse in avatar() instead.
    private android.os.Handler avatarIdleHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private Runnable avatarIdleRunnable;
    private void startAvatarIdle(android.view.View portrait) {
        if (portrait == null) return;
        stopAvatarIdle();
        portrait.animate().rotation(-4f).setDuration(220).withEndAction(() -> portrait.animate().rotation(4f).setDuration(220).withEndAction(() -> portrait.animate().rotation(0f).setDuration(220).start()).start()).start();
        avatarIdleRunnable = new Runnable() { public void run() {
            if (portrait.getParent() == null) return;
            portrait.animate().scaleY(0.88f).setDuration(90).withEndAction(() -> portrait.animate().scaleY(1f).setDuration(120).start()).start();
            avatarIdleHandler.postDelayed(this, 4200);
        } };
        avatarIdleHandler.postDelayed(avatarIdleRunnable, 4200);
    }
    private void stopAvatarIdle() { if (avatarIdleRunnable != null) avatarIdleHandler.removeCallbacks(avatarIdleRunnable); avatarIdleRunnable = null; }

    private View findViewWithTag(String tag) { return root == null ? null : root.findViewWithTag(tag); }

    private void testOllama(String endpoint, String model) {
        if (!isAllowedOllamaAddress(endpoint)) { toast("Use this phone, the laptop over USB, Tailscale or your home network, or a secure HTTPS address."); return; }
        worker.execute(() -> {
            String message;
            try {
                HttpURLConnection connection = (HttpURLConnection) new URL(endpoint.replaceAll("/+$", "") + "/api/tags").openConnection(); connection.setConnectTimeout(2500); connection.setReadTimeout(4000);
                JSONArray models = new JSONObject(new String(connection.getInputStream().readAllBytes(), StandardCharsets.UTF_8)).optJSONArray("models"); boolean found = false; List<String> names = new ArrayList<>();
                if (models != null) for (int i = 0; i < models.length(); i++) { String name = models.getJSONObject(i).optString("name", ""); names.add(name); if (name.equals(model)) found = true; }
                message = found ? "Connected · " + model : names.isEmpty() ? "Ollama responded, but no models were listed." : "Ollama is available. Models: " + String.join(", ", names);
                connection.disconnect();
                // Batch 2 (item 13): remember this check so the Home model dot is honest.
                boolean ok = found || !names.isEmpty();
                preferences.edit().putBoolean("model_last_ok", ok).putLong("model_last_check", System.currentTimeMillis()).apply();
            } catch (Exception error) { message = "Could not reach Ollama at this address. If using the laptop over USB, check the laptop link in Settings."; preferences.edit().putBoolean("model_last_ok", false).putLong("model_last_check", System.currentTimeMillis()).apply(); }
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
        if (!ipaAllows("vision.status.read")) { askIpaLevel("interactive", "the camera", () -> openCamera(front)); return; }
        try {
            File directory = new File(getFilesDir(), "camera"); if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Could not create private photo folder.");
            File image = File.createTempFile("ipa-", ".jpg", directory); pendingPhotoFile = image; pendingPhoto = FileProvider.getUriForFile(this, getPackageName() + ".files", image);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE); intent.putExtra(MediaStore.EXTRA_OUTPUT, pendingPhoto); intent.putExtra("android.intent.extras.CAMERA_FACING", front ? 1 : 0); intent.putExtra("android.intent.extras.LENS_FACING_FRONT", front); intent.setClipData(ClipData.newUri(getContentResolver(), "IPA camera photo", pendingPhoto)); intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION); startActivityForResult(intent, CAMERA_REQUEST);
        } catch (android.content.ActivityNotFoundException e) { if (pendingPhotoFile != null) pendingPhotoFile.delete(); toast("No camera app is available on this phone."); }
        catch (Exception e) { if (pendingPhotoFile != null) pendingPhotoFile.delete(); toast("Camera could not open. Check the phone's camera permission and try again."); }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == VOICE_REQUEST) {
            if (resultCode == RESULT_OK && data != null) { ArrayList<String> spoken = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS); if (spoken != null && !spoken.isEmpty()) { showPage("Ask"); EditText input = findInput(); if (input != null) input.setText(spoken.get(0)); return; } toast("IPA did not hear anything. Try again, or type instead."); }
            else if (resultCode == RESULT_CANCELED) toast("Voice input closed. Nothing was typed.");
            else toast("IPA did not hear anything. Try again, or type instead.");
        }
        if (requestCode == VOICE_NOTE_REQUEST) {
            if (resultCode == RESULT_OK && data != null) { ArrayList<String> spoken = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS); if (spoken != null && !spoken.isEmpty()) { if (saveRecord("memory", "Voice note", spoken.get(0))) toast("Voice note saved to Memory."); } else toast("IPA did not hear anything."); }
            else if (resultCode == RESULT_CANCELED) toast("Voice note closed. Nothing was saved.");
            else toast("IPA did not hear anything. Try again, or type instead.");
            return;
        }
        if (requestCode == CAMERA_REQUEST) {
            if (resultCode == RESULT_OK && pendingPhotoFile != null) {
                if (!pendingPhotoFile.isFile() || pendingPhotoFile.length() == 0) saveCameraThumbnail(data);
                if (pendingPhotoFile.isFile() && pendingPhotoFile.length() > 0) { preferences.edit().putString("lastPhoto", pendingPhotoFile.getAbsolutePath()).apply(); Toast.makeText(this, "Photo saved in IPA's private camera folder on this phone.", Toast.LENGTH_LONG).show(); showPage("Home"); }
                else { pendingPhotoFile.delete(); toast("Camera opened, but this camera app did not provide a photo. Try a different camera app."); }
            } else { if (pendingPhotoFile != null) pendingPhotoFile.delete(); toast(resultCode == RESULT_CANCELED ? "Camera closed without taking a photo." : "Camera could not save the photo. Allow camera access in Android settings and try again."); }
            pendingPhotoFile = null; pendingPhoto = null;
        }
        // Batch 4 (item 37): monthly report as a PDF, saved where Ian picks.
        if (requestCode == PDF_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out == null) throw new IllegalStateException("No file");
                    IpaBatch4.writeMonthlyPdf(out, store.list("memory"), store.list("task"), store.list("money"), store.list("health"), new SimpleDateFormat("MMMM yyyy", Locale.US).format(new Date()));
                    toast("Monthly report saved as a PDF.");
                } catch (Exception error) { toast("The report could not be saved."); }
            }
            return;
        }
        if (requestCode == EXPORT_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out == null) throw new IllegalStateException("No file");
                    try (OutputStreamWriter writer = new OutputStreamWriter(out, StandardCharsets.UTF_8)) { writer.write(buildBackupJson()); }
                    toast("Backup saved. Keep the file somewhere safe.");
                } catch (Exception error) { toast("The backup could not be saved."); }
            }
            return;
        }
        if (requestCode == IMPORT_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try (InputStream in = getContentResolver().openInputStream(data.getData())) {
                    if (in == null) throw new IllegalStateException("No file");
                    JSONObject root = new JSONObject(readAllText(in)); JSONArray records = root.optJSONArray("records");
                    if (records == null) throw new IllegalStateException("No records");
                    int added = 0;
                    for (int i = 0; i < records.length(); i++) {
                        JSONObject record = records.getJSONObject(i); String kind = record.optString("kind", "");
                        if (!"memory".equals(kind) && !"task".equals(kind) && !"history".equals(kind)) continue;
                        store.importRecord(kind, record.optString("title", ""), record.optString("body", ""), record.optBoolean("done", false) ? 1 : 0, record.optLong("remind_at", 0), record.optLong("created_at", System.currentTimeMillis())); added++;
                    }
                    ReminderReceiver.rescheduleAll(this);
                    toast(added + (added == 1 ? " item" : " items") + " loaded from the backup.");
                    if ("Settings".equals(currentPage)) showPage("Settings");
                } catch (Exception error) { toast("That file could not be read as an IPA backup."); }
            }
            return;
        }
        // Batch 4 (item 34): the emergency contact Ian picked in Settings.
        if (requestCode == EMERGENCY_PICK_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                String name = null; String number = null;
                try (android.database.Cursor cursor = getContentResolver().query(data.getData(), new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER}, null, null, null)) { if (cursor != null && cursor.moveToFirst()) { name = cursor.getString(0); number = cursor.getString(1); } }
                catch (Exception ignored) { }
                if (number == null || number.isBlank()) { toast("No phone number was picked."); return; }
                preferences.edit().putString("emergencyName", name == null ? "" : name).putString("emergencyPhone", number).apply();
                toast("Emergency contact saved: " + (name == null || name.isBlank() ? number : name) + ".");
                if ("Settings".equals(currentPage)) showPage("Settings");
            }
            return;
        }
        if (requestCode == PHOTO_MEMORY_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                File copy = copyUriToFolder(data.getData(), new File(getFilesDir(), "memory-photos"), "memory-");
                if (copy != null && saveRecord("memory", "Photo memory", copy.getAbsolutePath())) { toast("Photo saved to Memory."); showPage("Memory"); }
                else toast("That photo could not be saved.");
            }
            return;
        }
        if (requestCode == RECEIPT_PICK_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                File copy = copyUriToFolder(data.getData(), new File(getFilesDir(), "receipts"), "receipt-");
                if (copy != null) { try { store.add("receipt", "Receipt photo", copy.getAbsolutePath()); toast("Receipt photo saved. Type the amount by hand with the money entry."); } catch (Exception error) { toast("The receipt photo could not be saved."); } showPage("Life"); }
                else toast("That photo could not be saved.");
            }
            return;
        }
        if (requestCode == GGUF_PICK_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                String name = "model.gguf";
                try (android.database.Cursor cursor = getContentResolver().query(data.getData(), new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) name = cursor.getString(0); } catch (Exception ignored) { }
                if (!name.toLowerCase(Locale.ROOT).endsWith(".gguf")) name = name + ".gguf";
                File copy = IpaDirectModel.copyPickedFile(this, data.getData(), name);
                if (copy != null) { preferences.edit().putString("directModelPath", copy.getAbsolutePath()).putString("provider", "direct").putString("model", name.replace(".gguf", "")).apply(); toast("GGUF saved in IPA's folder. Ask IPA to try it — if it cannot open, IPA falls back to Ollama."); showPage("Models"); }
                else toast("That file could not be copied into IPA's folder.");
            }
            return;
        }
        if (requestCode == FAMILY_PICK_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                String name = null; String number = null;
                try (android.database.Cursor cursor = getContentResolver().query(data.getData(), new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER}, null, null, null)) { if (cursor != null && cursor.moveToFirst()) { name = cursor.getString(0); number = cursor.getString(1); } }
                catch (Exception ignored) { }
                if (number == null || number.isBlank()) { toast("No phone number was picked."); return; }
                preferences.edit().putString("familyName", name == null ? "" : name).putString("familyPhone", number).apply();
                toast("Trusted contact saved: " + (name == null || name.isBlank() ? number : name) + ".");
                if ("Settings".equals(currentPage)) showPage("Settings");
            }
            return;
        }
        if (requestCode == CONTACT_PICK_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                String number = null;
                try (android.database.Cursor cursor = getContentResolver().query(data.getData(), new String[]{ContactsContract.CommonDataKinds.Phone.NUMBER}, null, null, null)) { if (cursor != null && cursor.moveToFirst()) number = cursor.getString(0); }
                catch (Exception ignored) { }
                if (number == null || number.isBlank()) { toast("No phone number was picked."); return; }
                try { startActivity(new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(number)))); } catch (Exception error) { toast("Messages could not be opened."); }
            }
            return;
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
    // ---- Batch 2 helpers (items 9-17) ----
    // 15. Automatic theme: "auto" means dark AMOLED at night or when battery
    // saver is on; otherwise the theme Ian picked. "manual" always uses his pick.
    private String resolveTheme() {
        if (!"auto".equals(preferences.getString("themeMode", "manual"))) return preferences.getString("theme", "forest");
        boolean saver = false;
        try { android.os.PowerManager pm = getSystemService(android.os.PowerManager.class); saver = pm != null && pm.isPowerSaveMode(); } catch (Exception ignored) { }
        String auto = IpaBatch2.autoTheme(saver);
        return auto != null ? auto : preferences.getString("theme", "forest");
    }

    // 13. Model status dot, in plain words: green = online model, orange =
    // offline model, grey = no model. The dot on Home uses this text.
    private String modelDotText() {
        String provider = preferences.getString("provider", "ollama");
        String model = preferences.getString("model", "qwen3:4b");
        boolean hasKey = false;
        try { hasKey = !decryptSecret(preferences.getString("providerKey", "")).isBlank(); } catch (Exception ignored) { }
        boolean everChecked = preferences.contains("model_last_check");
        boolean lastOk = preferences.getBoolean("model_last_ok", false);
        String state = IpaBatch2.modelDotState(provider, hasKey, lastOk, everChecked);
        String dot = "online".equals(state) ? "● " : "offline".equals(state) ? "● " : "○ ";
        return dot + IpaBatch2.modelDotText(provider, model, state);
    }

    // 11. Voice replies: on by default — IPA reads answers out loud after
    // Ask. Never speaks when speech output is not ready (no silent failure).
    private boolean voiceRepliesOn() { return preferences.getBoolean("voiceRepliesOn", true); }

    private void speakReplyIfOn(String answer) {
        if (IpaIdeas.studyModeOn(preferences)) return; // Study mode silences voice replies.
        if (!voiceRepliesOn() || continuousListening) return;
        if (textToSpeech == null || !ttsReady) return;
        speakOut(answer, "ipa-auto-reply");
    }

    // 16. Share to IPA: another app shares text or a photo to IPA, and IPA
    // saves it as a memory on this phone. Sharing is the permission — IPA
    // never pulls content from other apps on its own.
    private void handleSharedIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String type = intent.getType();
        if (type == null) return;
        if (type.startsWith("text/")) {
            String shared = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (shared == null || shared.isBlank()) return;
            String title = shared.length() > 48 ? shared.substring(0, 48) : shared;
            if (saveRecord("memory", title, shared)) { toast("Saved to Memory."); showPage("Memory"); }
            setIntent(new Intent(Intent.ACTION_MAIN));
        } else if (type.startsWith("image/")) {
            Uri image = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (image == null) return;
            try {
                File directory = new File(getFilesDir(), "shared"); if (!directory.exists()) directory.mkdirs();
                File copy = new File(directory, "shared-" + System.currentTimeMillis() + ".jpg");
                try (java.io.InputStream in = getContentResolver().openInputStream(image); FileOutputStream out = new FileOutputStream(copy)) {
                    byte[] buffer = new byte[8192]; int read; while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
                }
                if (saveRecord("memory", "Photo shared to IPA", "Photo saved on this phone: " + copy.getAbsolutePath())) { toast("Photo saved to Memory."); showPage("Memory"); }
            } catch (Exception error) { toast("That photo could not be saved."); }
            setIntent(new Intent(Intent.ACTION_MAIN));
        }
    }

    // 17. Second device (A03) sync: this phone sends its memories + tasks to
    // the laptop, which holds them; the other phone pulls them from the
    // laptop. Only runs when Ian taps the button and the workspace link is
    // on. Nothing is deleted by a sync — only missing records are added.
    private void addSecondDeviceSyncSection() {
        addSectionHeading("Second device (A03)");
        card("Sync with your other phone", "Send this phone's memories and tasks to the laptop, then pull them onto your Galaxy A03 — or the other way round. The laptop must be on and the workspace link must be on. Nothing is deleted by a sync.");
        Button sync = button("Sync now with the other phone");
        sync.setOnClickListener(v -> syncWithSecondDevice());
        content.addView(sync, match());
    }

    private void syncWithSecondDevice() {
        if (!preferences.getBoolean("linkWorkspaceOn", false)) { toast("Turn on the workspace link first (Connect devices), then sync."); return; }
        String address = preferences.getString("laptopAddress", "").trim().replaceAll("/+$", "");
        if (address.isBlank()) { toast("Save the laptop address first (Connect devices), then sync."); return; }
        toast("Syncing with the laptop…");
        worker.execute(() -> {
            String result;
            try {
                String device = android.os.Build.MODEL == null ? "android-phone" : android.os.Build.MODEL;
                String payload = IpaBatch2.buildSyncPayload(device, store.list("memory"), store.list("task"));
                HttpURLConnection post = (HttpURLConnection) new URL(address + "/api/device-sync").openConnection();
                post.setRequestMethod("POST"); post.setConnectTimeout(5000); post.setReadTimeout(10000); post.setDoOutput(true); post.setRequestProperty("Content-Type", "application/json");
                try (OutputStream out = post.getOutputStream()) { out.write(payload.getBytes(StandardCharsets.UTF_8)); }
                int code = post.getResponseCode(); post.disconnect();
                if (code < 200 || code >= 300) throw new IllegalStateException("Laptop answered " + code);
                HttpURLConnection get = (HttpURLConnection) new URL(address + "/api/device-sync").openConnection();
                get.setConnectTimeout(5000); get.setReadTimeout(10000);
                String body = new String(get.getInputStream().readAllBytes(), StandardCharsets.UTF_8); get.disconnect();
                JSONObject all = new JSONObject(body);
                JSONArray devices = all.optJSONArray("devices");
                int added = 0;
                if (devices != null) {
                    for (int i = 0; i < devices.length(); i++) {
                        JSONObject other = devices.getJSONObject(i);
                        if (device.equals(other.optString("device", ""))) continue;
                        for (String[] fresh : IpaBatch2.newRecordsFromPayload(other.toString(), store.list("memory"))) {
                            if ("memories".equals(fresh[0])) { store.add("memory", fresh[1], fresh[2]); added++; }
                        }
                        for (String[] fresh : IpaBatch2.newRecordsFromPayload(other.toString(), store.list("task"))) {
                            if ("tasks".equals(fresh[0])) { store.add("task", fresh[1], fresh[2]); added++; }
                        }
                    }
                }
                result = "Sync done. " + added + " new record(s) pulled from the other phone.";
            } catch (Exception error) { result = "Sync did not work. Check the laptop is on and the workspace link address is right."; }
            String message = result; runOnUiThread(() -> { toast(message); showPage("Settings"); });
        });
    }

    private String deviceSummary() {
        int level = getSystemService(BatteryManager.class).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
        String connection = "Offline"; ConnectivityManager cm = getSystemService(ConnectivityManager.class); if (cm != null && cm.getActiveNetwork() != null) { NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork()); if (caps != null) connection = caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ? "Wi-Fi connected" : caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ? "Mobile data connected" : "Network connected"; }
        SensorManager sm = getSystemService(SensorManager.class); int sensors = sm == null ? 0 : sm.getSensorList(Sensor.TYPE_ALL).size();
        Intent batteryIntent = registerReceiver(null, new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED)); String power = "power state unknown";
        if (batteryIntent != null) { int status = batteryIntent.getIntExtra(BatteryManager.EXTRA_STATUS, -1); power = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL ? "charging" : "on battery"; }
        String conservation = level >= 0 && level <= 20 ? " · Battery is low: avoid long model jobs" : "";
        return android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL + " · Android " + android.os.Build.VERSION.RELEASE + "\nBattery " + (level < 0 ? "unknown" : level + "%") + " · " + power + " · " + connection + conservation + "\n" + sensors + " sensors found on this phone · IPA runs on this phone";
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
        transcriptLines.add(who + "\n" + value);
        // Batch 4 (item 36): save the chat on this phone, so Ian can come
        // back and continue where he left off.
        IpaBatch4.saveChatHistory(store, transcriptLines);
        addChatView(transcript, who, value);
    }
    private void addChatView(LinearLayout transcript, String who, String value) {
        TextView line = body(who + "\n" + value, who.equals("IPA") ? MINT : TEXT); line.setPadding(dp(12), dp(10), dp(12), dp(10)); line.setBackground(background(SURFACE, 18)); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.bottomMargin = dp(8); transcript.addView(line, p);
        if (who.equals("IPA")) { avatar("Success"); Button speak = button("Speak answer"); speak.setOnClickListener(v -> speakOut(value, "ipa-answer")); transcript.addView(speak, match()); }
        if (pageScroll != null) pageScroll.post(() -> pageScroll.fullScroll(View.FOCUS_DOWN));
    }
    private void title(String value, String subtitle) {
        TextView heading = body(value, screenAccent != 0 ? screenAccent : TEXT); heading.setTextSize((isNarrowScreen() ? 25 : 29) + (isBigText() ? 4 : 0)); heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD); content.addView(heading);
        TextView sub = body(subtitle, MUTED); sub.setTextSize(14); sub.setPadding(0, dp(3), 0, dp(18)); content.addView(sub);
        if ("Home".equals(value) || "IPA".equals(value) || "Ask IPA".equals(value)) {
            LinearLayout identity = new LinearLayout(this); identity.setGravity(Gravity.CENTER_VERTICAL); identity.setPadding(dp(10), dp(9), dp(14), dp(9)); identity.setBackground(background(SURFACE, 20)); identity.setElevation(dp(5));
            android.view.View portrait;
            int avatarSizeDp = "Home".equals(currentPage) ? 200 : "Ask".equals(currentPage) ? 130 : 64;
            LinearLayout.LayoutParams imageParams = new LinearLayout.LayoutParams(dp(avatarSizeDp), dp(avatarSizeDp)); imageParams.rightMargin = dp(12);
            if (avatarIsFace()) {
                // Animated face: the mp4 loops silently. If the video cannot
                // play, fall back to the still face picture.
                android.widget.VideoView video = new android.widget.VideoView(this); video.setTag("ipa-avatar-image"); video.setBackground(avatarBackground()); video.setClipToOutline(true);
                video.setVideoURI(android.net.Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.ipa_face_avatar));
                video.setOnPreparedListener(mp -> { mp.setLooping(true); mp.setVolume(0f, 0f); video.start(); });
                video.setOnErrorListener((mp, what, extra) -> { video.setVisibility(android.view.View.GONE); ImageView still = new ImageView(this); still.setTag("ipa-avatar-image"); still.setImageResource(R.drawable.ipa_face_avatar); still.setScaleType(ImageView.ScaleType.CENTER_CROP); still.setBackground(avatarBackground()); still.setClipToOutline(true); makeAvatarOpenCv(still); identity.addView(still, 0, imageParams); return true; });
                portrait = video; identity.addView(portrait, imageParams);
            } else {
                ImageView still = new ImageView(this); still.setTag("ipa-avatar-image"); still.setImageResource(avatarDrawable()); still.setScaleType(ImageView.ScaleType.CENTER_CROP); still.setBackground(avatarBackground()); still.setClipToOutline(true); portrait = still; identity.addView(portrait, imageParams);
            }
            makeAvatarOpenCv(portrait);
            identity.setOnClickListener(v -> openCvSite());
            identity.setOnLongClickListener(v -> { avatarLongPressMenu(); return true; });
            TextView status = body("IPA · Idle", MINT); status.setTag("ipa-avatar-state"); status.setTypeface(Typeface.DEFAULT, Typeface.BOLD); status.setTextSize(15); status.setSingleLine(false); identity.addView(status);
            content.addView(identity, match());
            // Small hint under the avatar, shown until Ian taps it once.
            if (!preferences.getBoolean("cvHintSeen", false)) { TextView cvHint = body("Tap my face to see my CV", MUTED); cvHint.setTextSize(12); cvHint.setPadding(dp(10), dp(2), dp(10), dp(6)); content.addView(cvHint); }
            startAvatarIdle(portrait);
        }
    }
    private void card(String heading, String detail) { LinearLayout card = new LinearLayout(this); card.setOrientation(LinearLayout.VERTICAL); card.setPadding(dp(16), dp(15), dp(16), dp(15)); card.setBackground(background(SURFACE, 22)); card.setElevation(dp(6)); TextView h = body(heading, MINT); h.setTypeface(Typeface.DEFAULT, Typeface.BOLD); card.addView(h); TextView d = body(detail, TEXT); d.setTextSize(isNarrowScreen() ? 13 : 14); d.setPadding(0, dp(7), 0, 0); d.setBreakStrategy(android.text.Layout.BREAK_STRATEGY_HIGH_QUALITY); d.setHyphenationFrequency(android.text.Layout.HYPHENATION_FREQUENCY_NORMAL); card.addView(d); LinearLayout.LayoutParams p = match(); p.bottomMargin = dp(12); content.addView(card, p); }
    private EditText field(String hint) { EditText input = new EditText(this); input.setHint(hint); input.setTextColor(TEXT); input.setHintTextColor(MUTED); input.setSingleLine(true); input.setBackground(background(SURFACE, 14)); input.setPadding(dp(13), dp(10), dp(13), dp(10)); return input; }
    private Button button(String label) { Button b = new Button(this); b.setText(label); b.setTextColor(BG); b.setAllCaps(false); b.setTypeface(Typeface.DEFAULT, Typeface.BOLD); b.setBackground(background(MINT, 16)); b.setElevation(dp(3)); b.setPadding(dp(10), dp(7), dp(10), dp(7)); b.setMinWidth(0); b.setMinimumWidth(0); b.setSingleLine(false); b.setMaxLines(2); b.setEllipsize(android.text.TextUtils.TruncateAt.END); return b; }
    private TextView body(String text, int color) { TextView v = new TextView(this); v.setText(text); v.setTextColor(color); v.setTextSize((isNarrowScreen() ? 14 : 15) + (isBigText() ? 3 : 0)); return v; }
    private GradientDrawable background(int color, int radius) { GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.argb(218, Color.red(color), Color.green(color), Color.blue(color)), Color.argb(190, Color.red(color), Color.green(color), Color.blue(color))}); d.setCornerRadius(dp(radius)); d.setStroke(dp(1), Color.argb(90, Color.red(MINT), Color.green(MINT), Color.blue(MINT))); return d; }
    private void applyTheme(String theme) { currentTheme = theme; if ("mombasa".equals(theme)) { BG = Color.rgb(10, 61, 74); SURFACE = Color.rgb(16, 94, 110); MINT = Color.rgb(46, 196, 182); TEXT = Color.rgb(234, 247, 245); MUTED = Color.rgb(180, 220, 215); } else if ("nairobi".equals(theme)) { BG = Color.rgb(18, 8, 43); SURFACE = Color.rgb(36, 18, 67); MINT = Color.rgb(192, 132, 252); TEXT = Color.rgb(243, 239, 255); MUTED = Color.rgb(200, 190, 230); } else if ("maasai".equals(theme)) { BG = Color.rgb(61, 10, 10); SURFACE = Color.rgb(107, 17, 17); MINT = Color.rgb(255, 90, 90); TEXT = Color.rgb(255, 233, 214); MUTED = Color.rgb(240, 200, 180); } else if ("coffee".equals(theme)) { BG = Color.rgb(36, 22, 17); SURFACE = Color.rgb(61, 39, 24); MINT = Color.rgb(217, 160, 91); TEXT = Color.rgb(247, 234, 217); MUTED = Color.rgb(210, 190, 165); } else if ("galaxy".equals(theme)) { BG = Color.rgb(5, 5, 16); SURFACE = Color.rgb(18, 18, 43); MINT = Color.rgb(139, 124, 255); TEXT = Color.rgb(232, 232, 255); MUTED = Color.rgb(190, 190, 220); } else if ("greengold".equals(theme)) { BG = Color.rgb(14, 42, 26); SURFACE = Color.rgb(28, 74, 46); MINT = Color.rgb(212, 175, 55); TEXT = Color.rgb(238, 247, 232); MUTED = Color.rgb(200, 220, 200); } else if ("lakesunset".equals(theme)) { BG = Color.rgb(43, 26, 46); SURFACE = Color.rgb(74, 42, 58); MINT = Color.rgb(255, 138, 92); TEXT = Color.rgb(255, 239, 230); MUTED = Color.rgb(235, 205, 195); } else if ("arctic".equals(theme)) { BG = Color.rgb(222, 233, 242); SURFACE = Color.rgb(244, 248, 252); MINT = Color.rgb(20, 115, 94); TEXT = Color.rgb(23, 42, 55); MUTED = Color.rgb(75, 98, 112); } else if ("graphite".equals(theme)) { BG = Color.rgb(27, 29, 34); SURFACE = Color.rgb(43, 46, 53); MINT = Color.rgb(143, 209, 184); TEXT = Color.rgb(237, 242, 239); MUTED = Color.rgb(168, 180, 174); } else if ("amoled".equals(theme)) { BG = Color.BLACK; SURFACE = Color.rgb(12, 14, 14); MINT = Color.rgb(130, 220, 184); TEXT = Color.WHITE; MUTED = Color.rgb(175, 190, 182); } else if ("nyumbani".equals(theme)) { BG = Color.rgb(46, 26, 14); SURFACE = Color.rgb(92, 52, 26); MINT = Color.rgb(255, 183, 77); TEXT = Color.rgb(255, 244, 220); MUTED = Color.rgb(232, 196, 150); } else { BG = Color.rgb(15, 30, 25); SURFACE = Color.rgb(27, 47, 39); MINT = Color.rgb(161, 211, 174); TEXT = Color.rgb(237, 244, 237); MUTED = Color.rgb(177, 194, 181); } if (root != null) { getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG); updateBackgroundOverlay(); } }
    // Background overlay: the Nyumbani savannah photo (Nyumbani theme only) plus
    // a waving Kenya flag in the top quarter, almost see-through (alpha ~0.25),
    // on EVERY theme while the toggle is on. The flag keeps waving forever;
    // it never fades away. The overlay draws the theme colour itself when the
    // photo is off, so the flag stays visible on Forest/Arctic/Graphite/AMOLED.
    private static final float FLAG_ALPHA = 0.25f; private static final float SHIELD_ALPHA = 0.25f; // same as FLAG_ALPHA: shield stays almost transparent, matching the flag
    private boolean flagOn() { return preferences.getBoolean("kenyaFlagOn", true); }
    // Themes with a real photo background. AMOLED has none on purpose:
    // plain black saves battery, and a photo would defeat the point.
    private boolean hasThemePhoto() { return !"amoled".equals(currentTheme); } // Every other theme has a verified photo in drawable-nodpi; AMOLED stays plain black on purpose.
    private void updateBackgroundOverlay() {
        if (root == null) return;
        boolean needOverlay = hasThemePhoto() || flagOn();
        if (!needOverlay) { hideBackgroundOverlay(); root.setBackgroundColor(BG); return; }
        root.setBackgroundColor(Color.TRANSPARENT);
        showBackgroundOverlay();
    }
    private void showBackgroundOverlay() {
        if (nyumbaniBackgroundView != null) {
            nyumbaniBackgroundView.setPhotoMode(hasThemePhoto()); nyumbaniBackgroundView.setTheme(currentTheme);
            nyumbaniBackgroundView.setFlagOn(flagOn());
            nyumbaniBackgroundView.setBgColor(BG);
            if (nyumbaniWaveAnimator != null && !nyumbaniWaveAnimator.isRunning()) nyumbaniWaveAnimator.start();
            return;
        }
        nyumbaniBackgroundView = new NyumbaniBackgroundView(this);
        nyumbaniBackgroundView.setPhotoMode(hasThemePhoto()); nyumbaniBackgroundView.setTheme(currentTheme);
        nyumbaniBackgroundView.setFlagOn(flagOn());
        nyumbaniBackgroundView.setBgColor(BG);
        android.view.View decor = getWindow().getDecorView();
        if (decor instanceof android.view.ViewGroup) ((android.view.ViewGroup) decor).addView(nyumbaniBackgroundView, 0, new android.view.ViewGroup.LayoutParams(-1, -1));
        nyumbaniWaveAnimator = ValueAnimator.ofFloat(0f, (float) (Math.PI * 2));
        nyumbaniWaveAnimator.setDuration(1800);
        nyumbaniWaveAnimator.setRepeatCount(ValueAnimator.INFINITE);
        nyumbaniWaveAnimator.addUpdateListener(a -> { if (nyumbaniBackgroundView != null) nyumbaniBackgroundView.setWavePhase((Float) a.getAnimatedValue()); });
        nyumbaniWaveAnimator.start();
    }
    private void hideBackgroundOverlay() { if (nyumbaniWaveAnimator != null) nyumbaniWaveAnimator.cancel(); if (nyumbaniBackgroundView != null) { android.view.View decor = getWindow().getDecorView(); if (decor instanceof android.view.ViewGroup) ((android.view.ViewGroup) decor).removeView(nyumbaniBackgroundView); nyumbaniBackgroundView = null; } }
    private static final class NyumbaniBackgroundView extends View { private float wavePhase = 0f; private boolean showPhoto = true; private boolean flagOn = true; private int bgColor = Color.rgb(15, 30, 25); private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG); private Bitmap savannahPhoto; private Bitmap themePhoto; private String themeName = ""; private final Rect srcRect = new Rect(); private final RectF dstRect = new RectF(); NyumbaniBackgroundView(Context context) { super(context); try { savannahPhoto = BitmapFactory.decodeResource(context.getResources(), R.drawable.nyumbani_savannah); } catch (Exception ignored) { savannahPhoto = null; } }
    // Photo for the current theme: forest, snow, city night, or savannah.
    // If the photo is missing, drawPhotoBackground falls back to the theme
    // colour, so the app still looks right.
    void setTheme(String theme) { if (theme == null || theme.equals(themeName)) return; themeName = theme; if (themePhoto != null && !themePhoto.isRecycled()) themePhoto.recycle(); themePhoto = null; String name = null; if ("forest".equals(theme)) name = "theme_forest"; else if ("arctic".equals(theme)) name = "theme_arctic"; else if ("graphite".equals(theme)) name = "theme_graphite"; else if ("nyumbani".equals(theme)) name = "nyumbani_savannah"; else if ("mombasa".equals(theme)) name = "theme_mombasa"; else if ("nairobi".equals(theme)) name = "theme_nairobi"; else if ("maasai".equals(theme)) name = "theme_maasai"; else if ("coffee".equals(theme)) name = "theme_coffee"; else if ("galaxy".equals(theme)) name = "theme_galaxy"; else if ("greengold".equals(theme)) name = "theme_greengold"; else if ("lakesunset".equals(theme)) name = "theme_lakesunset"; if (name != null) { int res = getResources().getIdentifier(name, "drawable", getContext().getPackageName()); if (res != 0) { try { themePhoto = BitmapFactory.decodeResource(getResources(), res); } catch (Exception ignored) { themePhoto = null; } } } invalidate(); } @Override protected void onDetachedFromWindow() { super.onDetachedFromWindow(); if (savannahPhoto != null && !savannahPhoto.isRecycled()) { savannahPhoto.recycle(); savannahPhoto = null; } if (themePhoto != null && !themePhoto.isRecycled()) { themePhoto.recycle(); themePhoto = null; } } void setWavePhase(float phase) { wavePhase = phase; invalidate(); } void setPhotoMode(boolean photo) { showPhoto = photo; invalidate(); } void setFlagOn(boolean on) { flagOn = on; invalidate(); } void setBgColor(int color) { bgColor = color; invalidate(); } @Override protected void onDraw(Canvas canvas) { super.onDraw(canvas); float w = getWidth(); float h = getHeight(); if (w <= 0 || h <= 0) return; if (showPhoto) drawPhotoBackground(canvas, w, h); else { paint.setShader(null); paint.setColor(bgColor); paint.setAlpha(255); canvas.drawRect(0, 0, w, h, paint); } if (flagOn) drawWavingFlag(canvas, w, h); } private void drawPhotoBackground(Canvas canvas, float w, float h) {
        // Realistic Nyumbani photo (option 3: dusk savannah, acacia + giraffe).
        // Center-crop it to fill the screen, whatever the phone's shape is.
        Bitmap photo = themePhoto != null ? themePhoto : savannahPhoto;
        if (photo != null && !photo.isRecycled()) {
            float bw = photo.getWidth(); float bh = photo.getHeight();
            float scale = Math.max(w / bw, h / bh);
            float dw = bw * scale; float dh = bh * scale;
            float left = (w - dw) / 2f; float top = (h - dh) / 2f;
            srcRect.set(0, 0, (int) bw, (int) bh); dstRect.set(left, top, left + dw, top + dh);
            paint.setShader(null); paint.setAlpha(255);
            canvas.drawBitmap(photo, srcRect, dstRect, paint);
        } else {
            // Fallback if the photo could not load: the theme colour.
            paint.setShader(null); paint.setColor(bgColor); canvas.drawRect(0, 0, w, h, paint);
        }
        // Readability scrim: a soft dark wash so cream text on Home/Ask/Memory/
        // Tasks stays readable over the bright photo. Strongest at the top and
        // bottom edges, lightest in the middle so the savannah still shows.
        paint.setShader(new LinearGradient(0, 0, 0, h, new int[]{Color.argb(110, 20, 10, 5), Color.argb(40, 20, 10, 5), Color.argb(120, 20, 10, 5)}, new float[]{0f, 0.5f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, paint); paint.setShader(null);
    } private void drawWavingFlag(Canvas canvas, float w, float h) { float flagH = h * 0.25f; int alpha = (int) (FLAG_ALPHA * 255); int[] stripes = {Color.BLACK, Color.WHITE, Color.rgb(187, 10, 19), Color.WHITE, Color.rgb(0, 102, 51)}; float[] heights = {0.30f, 0.05f, 0.30f, 0.05f, 0.30f}; float top = 0; for (int s = 0; s < stripes.length; s++) { float sh = flagH * heights[s]; Path path = new Path(); int steps = 24; for (int i = 0; i <= steps; i++) { float x = w * i / steps; float y = top + waveOffset(x, w); if (i == 0) path.moveTo(x, y); else path.lineTo(x, y); } for (int i = steps; i >= 0; i--) { float x = w * i / steps; path.lineTo(x, top + sh + waveOffset(x, w)); } path.close(); paint.setShader(null); paint.setColor(stripes[s]); paint.setAlpha(alpha); canvas.drawPath(path, paint); top += sh; } drawMaasaiShield(canvas, w, h, flagH, (int) (SHIELD_ALPHA * 255)); paint.setAlpha(255); } private void drawMaasaiShield(Canvas canvas, float w, float h, float flagH, int alpha) { float cx = w / 2f; float cy = flagH / 2f; paint.setStyle(Paint.Style.STROKE); paint.setStrokeWidth(w * 0.011f); paint.setColor(Color.WHITE); paint.setAlpha(alpha); drawWavyLine(canvas, w, cx - w * 0.14f, cy - flagH * 0.30f, cx + w * 0.14f, cy + flagH * 0.30f); drawWavyLine(canvas, w, cx - w * 0.14f, cy + flagH * 0.30f, cx + w * 0.14f, cy - flagH * 0.30f); drawSpearhead(canvas, w, cx + w * 0.14f, cy - flagH * 0.30f, alpha); drawSpearhead(canvas, w, cx - w * 0.14f, cy - flagH * 0.30f, alpha); Path shield = new Path(); shield.moveTo(cx, waveY(cx, cy - flagH * 0.36f, w)); shield.quadTo(cx + w * 0.055f, waveY(cx + w * 0.055f, cy - flagH * 0.20f, w), cx + w * 0.082f, waveY(cx + w * 0.082f, cy - flagH * 0.02f, w)); shield.quadTo(cx + w * 0.082f, waveY(cx + w * 0.082f, cy + flagH * 0.12f, w), cx + w * 0.05f, waveY(cx + w * 0.05f, cy + flagH * 0.24f, w)); shield.quadTo(cx + w * 0.02f, waveY(cx + w * 0.02f, cy + flagH * 0.32f, w), cx, waveY(cx, cy + flagH * 0.38f, w)); shield.quadTo(cx - w * 0.02f, waveY(cx - w * 0.02f, cy + flagH * 0.32f, w), cx - w * 0.05f, waveY(cx - w * 0.05f, cy + flagH * 0.24f, w)); shield.quadTo(cx - w * 0.082f, waveY(cx - w * 0.082f, cy + flagH * 0.12f, w), cx - w * 0.082f, waveY(cx - w * 0.082f, cy - flagH * 0.02f, w)); shield.quadTo(cx - w * 0.055f, waveY(cx - w * 0.055f, cy - flagH * 0.20f, w), cx, waveY(cx, cy - flagH * 0.36f, w)); shield.close(); paint.setStyle(Paint.Style.FILL); paint.setColor(Color.rgb(187, 10, 19)); paint.setAlpha(alpha); canvas.drawPath(shield, paint); Path leftPanel = new Path(); leftPanel.moveTo(cx - w * 0.008f, waveY(cx - w * 0.008f, cy - flagH * 0.30f, w)); leftPanel.quadTo(cx - w * 0.075f, waveY(cx - w * 0.075f, cy - flagH * 0.10f, w), cx - w * 0.082f, waveY(cx - w * 0.082f, cy + flagH * 0.02f, w)); leftPanel.quadTo(cx - w * 0.082f, waveY(cx - w * 0.082f, cy + flagH * 0.12f, w), cx - w * 0.05f, waveY(cx - w * 0.05f, cy + flagH * 0.24f, w)); leftPanel.quadTo(cx - w * 0.02f, waveY(cx - w * 0.02f, cy + flagH * 0.30f, w), cx - w * 0.008f, waveY(cx - w * 0.008f, cy + flagH * 0.32f, w)); leftPanel.quadTo(cx - w * 0.045f, waveY(cx - w * 0.045f, cy + flagH * 0.10f, w), cx - w * 0.038f, waveY(cx - w * 0.038f, cy, w)); leftPanel.quadTo(cx - w * 0.045f, waveY(cx - w * 0.045f, cy - flagH * 0.10f, w), cx - w * 0.008f, waveY(cx - w * 0.008f, cy - flagH * 0.30f, w)); leftPanel.close(); Path rightPanel = new Path(); rightPanel.moveTo(cx + w * 0.008f, waveY(cx + w * 0.008f, cy - flagH * 0.30f, w)); rightPanel.quadTo(cx + w * 0.075f, waveY(cx + w * 0.075f, cy - flagH * 0.10f, w), cx + w * 0.082f, waveY(cx + w * 0.082f, cy + flagH * 0.02f, w)); rightPanel.quadTo(cx + w * 0.082f, waveY(cx + w * 0.082f, cy + flagH * 0.12f, w), cx + w * 0.05f, waveY(cx + w * 0.05f, cy + flagH * 0.24f, w)); rightPanel.quadTo(cx + w * 0.02f, waveY(cx + w * 0.02f, cy + flagH * 0.30f, w), cx + w * 0.008f, waveY(cx + w * 0.008f, cy + flagH * 0.32f, w)); rightPanel.quadTo(cx + w * 0.045f, waveY(cx + w * 0.045f, cy + flagH * 0.10f, w), cx + w * 0.038f, waveY(cx + w * 0.038f, cy, w)); rightPanel.quadTo(cx + w * 0.045f, waveY(cx + w * 0.045f, cy - flagH * 0.10f, w), cx + w * 0.008f, waveY(cx + w * 0.008f, cy - flagH * 0.30f, w)); rightPanel.close(); paint.setColor(Color.BLACK); paint.setAlpha(alpha); canvas.drawPath(leftPanel, paint); canvas.drawPath(rightPanel, paint); Path upperLeaf = new Path(); upperLeaf.moveTo(cx, waveY(cx, cy - flagH * 0.30f, w)); upperLeaf.quadTo(cx + w * 0.030f, waveY(cx + w * 0.030f, cy - flagH * 0.17f, w), cx, waveY(cx, cy - flagH * 0.05f, w)); upperLeaf.quadTo(cx - w * 0.030f, waveY(cx - w * 0.030f, cy - flagH * 0.17f, w), cx, waveY(cx, cy - flagH * 0.30f, w)); upperLeaf.close(); Path lowerLeaf = new Path(); lowerLeaf.moveTo(cx, waveY(cx, cy + flagH * 0.05f, w)); lowerLeaf.quadTo(cx + w * 0.030f, waveY(cx + w * 0.030f, cy + flagH * 0.17f, w), cx, waveY(cx, cy + flagH * 0.30f, w)); lowerLeaf.quadTo(cx - w * 0.030f, waveY(cx - w * 0.030f, cy + flagH * 0.17f, w), cx, waveY(cx, cy + flagH * 0.05f, w)); lowerLeaf.close(); paint.setColor(Color.WHITE); paint.setAlpha(alpha); canvas.drawPath(upperLeaf, paint); canvas.drawPath(lowerLeaf, paint); paint.setStyle(Paint.Style.STROKE); paint.setStrokeWidth(w * 0.005f); paint.setColor(Color.rgb(187, 10, 19)); paint.setAlpha(alpha); drawWavyLine(canvas, w, cx, cy - flagH * 0.30f, cx, cy + flagH * 0.30f); paint.setStyle(Paint.Style.FILL); paint.setColor(Color.WHITE); paint.setAlpha(alpha); canvas.drawCircle(cx, waveY(cx, cy, w), w * 0.012f, paint); } private float waveY(float x, float y, float w) { return y + waveOffset(x, w); } private void drawWavyLine(Canvas canvas, float w, float x0, float y0, float x1, float y1) { Path p = new Path(); int n = 16; for (int i = 0; i <= n; i++) { float t = i / (float) n; float x = x0 + (x1 - x0) * t; float y = y0 + (y1 - y0) * t; if (i == 0) p.moveTo(x, waveY(x, y, w)); else p.lineTo(x, waveY(x, y, w)); } canvas.drawPath(p, paint); } private void drawSpearhead(Canvas canvas, float w, float x, float y, int alpha) { float s = w * 0.016f; float wy = waveY(x, y, w); Path p = new Path(); p.moveTo(x, wy - s); p.lineTo(x + s * 0.6f, wy + s * 0.5f); p.lineTo(x - s * 0.6f, wy + s * 0.5f); p.close(); paint.setStyle(Paint.Style.FILL); paint.setColor(Color.WHITE); paint.setAlpha(alpha); canvas.drawPath(p, paint); paint.setStyle(Paint.Style.STROKE); } private float waveOffset(float x, float w) { return (float) (Math.sin(x / w * Math.PI * 3 + wavePhase) * h() * 0.012f); } private float h() { return getHeight(); } }
    private LinearLayout.LayoutParams match() { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.bottomMargin = dp(10); return p; }
    private int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }
    // Responsive fit: TECNO Spark 50 4G and Galaxy A03 Core are both ~360-480dp
    // wide, so "narrow" is under 400dp. On a narrow screen the app uses smaller
    // side padding, smaller titles and avatar, and paired buttons stack instead
    // of squeezing side by side. All sizes here are dp (density-scaled), never
    // raw pixels, so the same code fits both phones.
    private int screenWidthDp() { return (int) (getResources().getDisplayMetrics().widthPixels / getResources().getDisplayMetrics().density + 0.5f); }
    private boolean isNarrowScreen() { return screenWidthDp() < 400; }
    private LinearLayout pairRow() { LinearLayout row = new LinearLayout(this); row.setOrientation(isNarrowScreen() ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL); row.setGravity(Gravity.CENTER); return row; }
    private void addToPairRow(LinearLayout row, Button first, Button second) {
        if (isNarrowScreen()) { row.addView(first, match()); row.addView(second, match()); return; }
        LinearLayout.LayoutParams firstParams = new LinearLayout.LayoutParams(0, -2, 1); firstParams.setMargins(0, 0, dp(6), dp(10)); row.addView(first, firstParams);
        LinearLayout.LayoutParams secondParams = new LinearLayout.LayoutParams(0, -2, 1); secondParams.setMargins(dp(6), 0, 0, dp(10)); row.addView(second, secondParams);
    }
    private void toast(String message) { Toast.makeText(this, message, Toast.LENGTH_SHORT).show(); }
    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) { super.onRequestPermissionsResult(requestCode, permissions, grantResults); if (requestCode == NOTIFICATION_PERMISSION) { if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) { toast("Pop-up reminders are on."); deliverDueReminders(); } else toast("Pop-up reminders stay off. Reminders still show in Tasks."); showPage("Tasks"); return; } if (requestCode == PERMISSION_SCREEN_REQUEST) { if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) toast("Android permission granted."); else toast("Android permission was not granted. That ability stays off."); showPage("Permissions"); return; } if (requestCode == CONTINUOUS_VOICE_PERMISSION) { if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) beginContinuousVoice(); else toast("Microphone permission was not granted."); } if (requestCode == BLUETOOTH_PERMISSION) { if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) showPairedBluetooth(); else toast("Bluetooth permission was not granted."); } if (requestCode == VOICE_PERMISSION) { if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) { if ("Voice".equals(currentPage)) showPage("Voice"); else launchVoiceInput(); } else toast("Microphone permission was not granted. Voice stays off \u2014 typing still works."); } if (requestCode == 45 && pendingWebPermission != null) { boolean granted = true; for (String permission : permissions) if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) granted = false; PermissionRequest request = pendingWebPermission; pendingWebPermission = null; if (granted) request.grant(request.getResources()); else request.deny(); } }
    @Override protected void onSaveInstanceState(Bundle outState) { super.onSaveInstanceState(outState); outState.putStringArrayList("transcript", transcriptLines); }
    @Override protected void onStop() { super.onStop(); if (continuousListening) stopContinuousVoice(); }
    @Override protected void onResume() { super.onResume(); deliverDueReminders(); }
    @Override public void onBackPressed() { if ("Workspace".equals(currentPage) && workspaceView != null && workspaceView.getVisibility() == View.VISIBLE && workspaceView.canGoBack()) { workspaceView.goBack(); return; } if (!"Home".equals(currentPage)) showPage("Home"); else super.onBackPressed(); }
    @Override protected void onDestroy() { super.onDestroy(); stopAvatarIdle(); hideBackgroundOverlay(); worker.shutdownNow(); if (store != null) store.close(); if (textToSpeech != null) { textToSpeech.stop(); textToSpeech.shutdown(); } }
}
