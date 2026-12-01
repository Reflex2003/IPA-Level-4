package com.ianmorgan.ipa;

import android.app.ActivityManager;
import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Phase 6 Spike 2 — run a GGUF model directly on the phone (provider "direct").
 *
 * STATUS: UNCOMPILED / UNVERIFIED. There is no Android SDK on this machine,
 * so this file has never been compiled and the llama.cpp AAR has never been
 * resolved here. The dependency is added in android-app/app/build.gradle
 * (net.ladenthin:llama-android:5.1.0 — the version documented in
 * docs/IPA-PHASE6-DIRECT-GGUF.md; 6.0.0 is the current release on Maven
 * Central and changes the layout, so 5.1.0 was kept on purpose). Ian must
 * run the build on his laptop and confirm the AAR resolves before this
 * path is trusted.
 *
 * Design (from docs/IPA-PHASE6-DIRECT-GGUF.md):
 * - First target: Qwen3-1.7B Q4_K_M (~1.1 GB), already on the phone in
 *   Termux at ~/models/qwen3-1.7b/. IPA never reads another app's private
 *   folder — a GGUF is picked with the Storage Access Framework and copied
 *   once into IPA's own folder (getFilesDir()/models/), then loaded from there.
 * - RAM check before loading: the file needs roughly 1.5x its size free.
 *   A 4B model is likely too big on the TECNO Spark 50; 1-2B only.
 * - Any failure falls back to Ollama with a plain-English message. Never
 *   crash, never silently use a different model.
 *
 * The actual llama.cpp call is done by reflection on purpose: the exact
 * net.ladenthin.llama API surface has not been verified against the AAR
 * in this environment, so no direct import is taken here. If the class is
 * not on the classpath (AAR missing / API renamed), generate() throws a
 * clear error and the caller falls back to Ollama. When Ian's laptop
 * build confirms the real API, replace the reflective call below with a
 * direct one — the file/method names and the fallback contract stay.
 */
final class IpaDirectModel {
    private IpaDirectModel() {}

    static final String PROVIDER_DIRECT = "direct";
    static final String DEFAULT_DIRECT_MODEL = "qwen3-1.7b";

    /** IPA's own models folder. Only files here (or picked by Ian) are loaded. */
    static File modelsDir(Context context) {
        File dir = new File(context.getFilesDir(), "models");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    static List<File> localGgufFiles(Context context) {
        List<File> out = new ArrayList<>();
        File dir = modelsDir(context);
        File[] files = dir.listFiles();
        if (files == null) return out;
        for (File file : files) if (file.isFile() && file.getName().toLowerCase(java.util.Locale.ROOT).endsWith(".gguf")) out.add(file);
        return out;
    }

    /** True when the phone has enough free RAM to load this file (file x 1.5 + 512 MB headroom). */
    static boolean ramOk(Context context, File modelFile) {
        try {
            ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            manager.getMemoryInfo(info);
            long needed = (long) (modelFile.length() * 1.5) + 512L * 1024L * 1024L;
            return info.availMem >= needed;
        } catch (Exception ignored) { return false; }
    }

    static String ramNote(Context context, File modelFile) {
        try {
            ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            manager.getMemoryInfo(info);
            long mb = modelFile.length() / (1024 * 1024);
            long freeMb = info.availMem / (1024 * 1024);
            return "Model file: " + mb + " MB. Free memory now: " + freeMb + " MB. Needs about " + (mb * 3 / 2 + 512) + " MB free.";
        } catch (Exception ignored) { return "Memory could not be checked on this phone."; }
    }

    /** Copy a user-picked GGUF (Storage Access Framework Uri) into IPA's own folder. Returns the copy, or null. */
    static File copyPickedFile(Context context, android.net.Uri uri, String name) {
        try {
            File target = new File(modelsDir(context), name == null || name.isBlank() ? "model-" + System.currentTimeMillis() + ".gguf" : name);
            try (InputStream in = context.getContentResolver().openInputStream(uri); FileOutputStream out = new FileOutputStream(target)) {
                byte[] buffer = new byte[8192];
                int read;
                while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
            }
            return target;
        } catch (Exception ignored) { return null; }
    }

    static String savedModelPath(SharedPreferences prefs) {
        return prefs.getString("directModelPath", "");
    }

    /**
     * Try to answer with the direct model. Throws on any failure — the
     * caller must fall back to Ollama and say so in plain English.
     * UNVERIFIED: reflective best-effort call; see the class comment.
     */
    static String generate(Context context, File modelFile, String prompt) throws Exception {
        if (modelFile == null || !modelFile.isFile()) throw new IllegalStateException("No GGUF file is saved in IPA yet. Pick one first.");
        if (!ramOk(context, modelFile)) throw new IllegalStateException("Not enough free memory to open this model on this phone. " + ramNote(context, modelFile));
        // Load the native library if the AAR is present; missing library = fall back.
        try { System.loadLibrary("jllama"); } catch (Throwable loadError) { throw new IllegalStateException("The direct-model engine is not in this build yet (native library missing). Using Ollama instead.", loadError); }
        Class<?> modelClass;
        try { modelClass = Class.forName("net.ladenthin.llama.LlamaModel"); }
        catch (ClassNotFoundException missing) { throw new IllegalStateException("The direct-model engine is not in this build yet (llama API class missing). Using Ollama instead.", missing); }
        // Best-effort reflective call: look for a generate/complete/chat
        // method that takes a String. If the API differs, this throws and
        // the caller falls back — it never pretends an answer came from
        // the direct model.
        try {
            Object model = null;
            for (java.lang.reflect.Constructor<?> c : modelClass.getConstructors()) {
                Class<?>[] params = c.getParameterTypes();
                if (params.length >= 1 && params[0] == String.class) { model = c.newInstance(modelFile.getAbsolutePath()); break; }
                if (params.length >= 1 && params[0] == java.nio.file.Path.class) { model = c.newInstance(modelFile.toPath()); break; }
            }
            if (model == null) throw new IllegalStateException("The direct-model engine API does not match this build. Using Ollama instead.");
            for (String methodName : new String[]{"generate", "complete", "chat", "predict"}) {
                try {
                    java.lang.reflect.Method m = modelClass.getMethod(methodName, String.class);
                    Object answer = m.invoke(model, prompt);
                    if (answer != null) return String.valueOf(answer);
                } catch (NoSuchMethodException ignored) { }
            }
            throw new IllegalStateException("The direct-model engine API does not match this build. Using Ollama instead.");
        } catch (IllegalStateException e) { throw e; }
        catch (Exception e) { throw new IllegalStateException("The direct model could not answer. Using Ollama instead.", e); }
    }
}
