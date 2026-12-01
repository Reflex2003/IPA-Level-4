# Phase 6 — Run GGUF models directly in IPA, without Ollama

**Status:** design + spike (2026-12-01). NOT implemented. No native engine and no
WASM engine exists in IPA yet. Ollama remains the only working local-model path.

**Why Ian asked:** he downloaded Gemma 4 E2B-it in the LocalAI app and asked
"is there no option to run Gemma directly in IPA instead of using Ollama?"
— and confirmed: "Yeah, for IPA web too."

**What we already know (verified 2026-12-01):**
- IPA talks to Ollama over HTTP only (Android: `http://127.0.0.1:11434` via
  Termux; web: the laptop's Ollama). There is no direct model-loading code.
- The LocalAI app's Gemma 4 file is **not reachable**: it lives in LocalAI's
  private folder; Termux gets `Permission denied` on
  `/storage/emulated/0/Android/data/` (Android 16). LocalAI has no API/server,
  so IPA cannot connect to it — same verdict as Google AI Edge Gallery.
- Ian already has a GGUF IPA *can* reach: Qwen3-1.7B at
  `~/models/qwen3-1.7b/Qwen3-1.7B-Q4_K_M.gguf` in Termux.
  (The other `.gguf` files under `llama.cpp/models/` are vocab files, not models.)

## 1. Android: embed llama.cpp natively

**Chosen approach — prebuilt llama.cpp AAR, not a hand-written JNI bridge.**
`bernardladenthin/java-llama.cpp` ships `llama-android` as a normal Maven/AAR
dependency: the `net.ladenthin:llama` Java API plus CI-built native libraries
(`libjllama.so` + `libggml-cpu-<variant>.so` per ARM level, 16 KB page-size
compliant, minSdk 28 — IPA is minSdk 26 today, so minSdk must rise to 28 or
the AAR must be gated). No NDK build, no git submodule, no manual ProGuard
rules. Models are ordinary GGUF files on device storage; pass the absolute
path to `ModelParameters.setModel`. This is the lowest-risk native path.

Alternative (only if the AAR does not fit): vendor trimmed llama.cpp source
under `android-app/app/src/main/cpp/` + CMake via
`externalNativeBuild`, reusing llama.cpp's official Android sample
(`examples/llama.android`) as the JNI bridge — the pattern MiniMed's ADR-0014
documents. More control, much more build work on Ian's laptop (NDK + CMake).

**How it fits IPA (Java app, `MainActivity.java`, compileSdk 36 / targetSdk 35):**
- New provider key `direct` alongside `ollama` / `openai` / `gemini` /
  `openrouter`. `askIpa()` gains a direct branch: if `direct` is chosen,
  call the llama.cpp API on a background thread and stream tokens into the
  Ask transcript the same way Ollama streaming does today. All other paths
  (offline commands, cloud consent, voice replies, history) stay unchanged.
- Model loading: `llama_load_model_from_file(path, params)` on a worker
  thread, one model at a time, with a "Loading model…" state and a cancel.
  Free the model (`llama_free_model`) when switching models or on low memory.
- Context: start small — 2048 tokens, 4 threads — and let Ian raise it in
  Settings only if the phone stays responsive.

**Where GGUF files come from (only places IPA may read):**
- IPA's own storage folder (`getFilesDir()/models/`), e.g. a model Ian
  copies there with a file manager, or one IPA downloads itself from
  Hugging Face (user taps Download; show size first).
- A user-picked file via the Storage Access Framework (`ACTION_OPEN_DOCUMENT`,
  `*.gguf`): copy it once into IPA's own folder, then load from there.
- **Never** another app's private folder (LocalAI, Edge Gallery). Android
  forbids it, and IPA must not try to work around it. The LocalAI Gemma 4
  file stays unusable unless Ian downloads the same model himself as a GGUF.

**Devices — honest limits:**
- TECNO Spark 50 (KN4): Qwen3-1.7B Q4_K_M (~1.1 GB file) needs roughly
  1.5–2 GB free RAM while loaded. A 4B model (~2.5 GB) is likely too big
  alongside Android + IPA; expect slow generation and possible kills.
  Target first: **1–2B models only** (Qwen3-1.7B, Gemma 3 1B, Llama 3.2 1B).
- Galaxy A03 Core (SM-A032F): much less RAM — 1B models only, and only
  with nothing else running. Direct load may simply not be viable there;
  the A03 keeps using Ollama-on-the-laptop.
- Battery/heat: expect the phone to get warm and drain faster while
  generating. Direct load must stop when IPA leaves Ask, and must never run
  in the background.
- **Fallback (mandatory):** any direct-load failure (file missing, out of
  memory, native library fails to load) shows plain-English "That model
  could not open on this phone — using Ollama instead" and falls back to
  Ollama. Never crash, never silently use a different model.

## 2. Web: run GGUF in the browser

**Decision: wllama (llama.cpp WASM), NOT WebLLM.**
- WebLLM (MLC) does **not** support GGUF at all — its registry is MLC-compiled
  models only (maintainer: "GGUF is not supported with MLC-LLM"). It cannot
  load Ian's Qwen3 or Gemma GGUF files.
- **wllama** (`@wllama/wllama`, npm) is a WebAssembly binding for llama.cpp:
  loads a GGUF file as-is (even >4 GB, split across workers), runs in a
  worker so the UI stays responsive, works in every modern browser
  (Chrome/Edge/Firefox/Safari — WASM since 2017), with optional WebGPU
  acceleration in v3+. Multi-thread needs COOP/COEP headers on the server.
- One WASM instance has a 4 GB memory cap; bigger models split across
  `rpc_workers` automatically. Recommended quantizations: Q4/Q5/Q6.

**How it fits IPA web (`public/app.js`, `src/server.js`):**
- New provider `direct` in the Models view. When chosen, the browser loads
  `@wllama/wllama` (bundled locally, not a CDN — IPA is offline-first),
  then loads the GGUF either from a file Ian picks (`<input type=file>`,
  kept in IndexedDB so it survives reloads) or from a Hugging Face URL
  Ian pastes (downloaded once, cached in IndexedDB/Cache Storage).
- Inference runs in a Web Worker; tokens stream into the chat panel the
  same way Ollama replies do today. The server is not involved — the model
  never leaves the laptop browser.
- **RAM limits:** the browser tab is the limit. On Ian's HP laptop, 1–4B
  models are realistic; 7B+ will be slow or fail. On a phone browser, 1B
  only. Show the model size and a "your device may be too slow" warning
  before a big download.
- **Fallback:** if WASM/WebGPU is unavailable, or the model fails to load,
  fall back to laptop Ollama with a plain message. Same as Android.

## 3. Gemma specifically: GGUF vs .task

- **GGUF path (this design):** Gemma 3/4 ship as GGUF quantizations on
  Hugging Face (e.g. `bartowski` / `unsloth` GGUF repos). Both llama.cpp
  (Android) and wllama (web) can load them directly. This is the path
  Phase 6 takes.
- **.task path (LiteRT-LM / MediaPipe LLM Inference):** Google's on-device
  format for Gemma (`.litertlm` / `.task`). It is a *different* file from
  GGUF — you cannot feed a GGUF to it, and you cannot feed a `.task` to
  llama.cpp. Google AI Edge Gallery uses this format, which is one reason
  IPA cannot reuse Edge Gallery's models. **Not chosen:** it would need a
  second engine, a second model download, and it only supports a handful
  of verified Gemma models.
- **Gemma 4 E2B-it:** the LocalAI download is inside LocalAI's private
  storage and cannot be reused. To run Gemma 4 in IPA, Ian downloads the
  GGUF himself — e.g. a `gemma-3-4b-it` / `gemma-4` Q4_K_M GGUF from
  Hugging Face into IPA's models folder (Android) or picks it in the
  browser (web). Target model for the spike: **Qwen3-1.7B first** (Ian
  already has the file), Gemma second once the pipeline works.

## 4. Phased plan

1. **Spike (this task, done in design only):** this doc + the honest
   "coming soon" entry in the model picker (Android + web). No engine code.
2. **Spike 2 (laptop, Ian's decision needed):** pick the first target
   model — recommended **Qwen3-1.7B Q4_K_M** (already on the phone) —
   and confirm the AAR dependency resolves in `npm run android:build`.
   If the AAR does not fit, fall back to the vendored-source + CMake plan.
3. **Android direct load:** add provider `direct`, load one GGUF from
   IPA's folder, Ask works offline with no Ollama running, fallback to
   Ollama on any failure. Test on TECNO first, then A03 (expect 1B only).
4. **Web WASM load:** bundle `@wllama/wllama`, file-picker + IndexedDB
   cache, worker streaming, fallback to laptop Ollama. Test in Chrome on
   the laptop first.
5. **Gemma support:** download a Gemma GGUF (Q4_K_M), verify it loads on
   both platforms, add it to the model picker as a named option.
6. **Polish:** download progress + size warnings, per-model RAM check
   before loading, "stop model" button, battery/heat note in Settings.

## 5. Risks (honest)

- Speed on low-end phones will be slow (a few tokens/second for 1.7B on
  CPU); this is a property of the hardware, not a bug to fix by retrying.
- RAM: loading a model that does not fit kills IPA or the whole phone's
  foreground app. The RAM check before loading is not optional.
- APK size grows (native `.so` files, roughly tens of MB) and the web
  bundle grows (WASM files, cached once).
- Build complexity: Android needs the AAR (or NDK + CMake); web needs
  COOP/COEP headers for multi-thread WASM. Both are new build steps on
  Ian's laptop.
- Gemma licensing: Gemma models need the Google Gemma licence accepted on
  Hugging Face before download — Ian-only, in his browser.

## 6. Decisions Ian must make

1. First target model: **Qwen3-1.7B (recommended, already on the phone)**
   or Gemma first (needs a fresh GGUF download)?
2. Is raising Android `minSdk` 26 → 28 acceptable for the AAR path?
   (A03 Core runs Android 12+, so 28 is safe there; it only drops very
   old devices IPA does not target.)
3. Web: is downloading a GGUF into the browser (IndexedDB, ~1–2.5 GB)
   acceptable, or should web direct-load only accept a file Ian picks
   from disk?

## Sources

- WebLLM vs GGUF: WebLLM/MLC does not support GGUF (maintainer, issue
  #2227); wllama wraps llama.cpp WASM and loads GGUF as-is, 160k+ models
  on Hugging Face (localmode.dev, `@wllama/wllama` npm).
- Android AAR: `bernardladenthin/java-llama.cpp` — `llama-android` AAR,
  minSdk 28, 16 KB page-size compliant, `System.loadLibrary("jllama")`.
- Vendored-source pattern: MiniMed ADR-0014 (llama.cpp + CMake + official
  Android sample as JNI bridge); LocalAI's own write-up (shanaka.dev) on
  native llama.cpp on Android.
