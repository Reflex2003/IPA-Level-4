# IPA rebuild — Phase 4: Voice

Branch `phase1-standalone`, commit to be made after this note. Not pushed.
No compile/APK on this VM (no Java/Android SDK) — laptop build is still
`npm run android:build`, then `npm run android:install:spark`.

## What changed in the app (MainActivity.java + res/xml/shortcuts.xml + manifest)

1. **One-shot voice input (`startVoice`) fixed end-to-end**
   - Before: no mic-permission check, no check that a speech service exists,
     and cancelling / hearing nothing produced no message at all.
   - Now: IPA level (Interactive) → speech-service available → mic permission
     (requested with a clear message if missing) → recognizer intent, with
     `en-KE` language and offline preferred. Cancel says "Voice input closed.
     Nothing was typed." No speech says "IPA did not hear anything. Try
     again, or type instead."
2. **Continuous voice errors in simple English** (`voiceErrorMessage`)
   - Network: "Voice needs internet right now. Check the connection, or type
     instead." Server: "The voice service did not answer. Try again in a
     bit." Audio: "The microphone could not be heard." No-match / speech
     timeout still restart listening; permission denial still stops with the
     settings hint.
3. **Continuous voice no longer listens off-screen.** Leaving the Ask screen
   (including opening Workspace) stops it. Before, it kept listening and
   sending answers into a detached Ask view.
4. **Spoken replies are honest about TTS.** A `ttsReady` flag is set from the
   TextToSpeech init result and language check. One helper, `speakOut()`,
   serves the Speak answer button, the speaker test, and continuous replies:
   if speech output is not ready, IPA says so instead of failing silently.
   Continuous replies still resume listening after speaking.
5. **Voice settings screen** (Settings → Voice settings, and `showVoice()`):
   voice input, continuous voice, spoken replies, mic + IPA-level status,
   an Allow microphone button, Start listening, Test speaker, and the
   wake-word status card below.
6. **No new permissions.** Only `RECORD_AUDIO`, already in the manifest.
   Voice still needs both layers: Android mic permission AND IPA level
   Interactive (`vision.status.read`). Denial degrades to typing, never
   blocks the rest of the app.

## Wake-word spike — verdict: NOT feasible to ship in this phase

Verified by web search (2026-12-01), not invented:

- **Android has no built-in wake-word API for third-party apps.** "Hey
  Google" belongs to the system assistant; an app cannot hook it.
- **Picovoice Porcupine is the real on-device option.** Wake-word engine,
  Android SDK on Maven Central (`ai.picovoice:picovoice-android`), runs
  fully on-device, small CPU/memory footprint. Custom wake words (e.g.
  "Hey IPA") are trained in the free Picovoice Console; the free plan is
  for personal, non-commercial use. An AccessKey is required and needs
  internet to validate plan limits (runtime stays local). No public
  battery figure exists — Picovoice says benchmark on the target device;
  comparable lightweight engines are quoted around 1–3% battery per hour.
  False-alarm claim for Porcupine: under 1 false alarm per 10 hours at
  10 dB SNR in its benchmark. Both figures are vendor claims, not
  measured on the TECNO Spark 50.
- **Vosk is NOT a wake-word engine.** Offline speech toolkit, Android AAR
  (`com.alphacephei:vosk-android`), ~50 MB model, Apache 2.0 — but it does
  full transcription, not keyword spotting, and is heavier and less
  accurate than Porcupine for this job.
- **What shipping a wake word would actually need:** a Picovoice account
  (Ian-only sign-up), an AccessKey, a trained "Hey IPA" model file, a new
  Gradle dependency, a foreground service with a visible "listening for
  wake word" indicator and a one-tap off switch, and a measured battery /
  false-trigger test on the TECNO Spark 50. None of that is in this phase,
  and none of it was done silently.

**Honest alternative shipped instead:** a home-screen shortcut
("Talk to IPA", long-press the IPA icon) plus a "Start listening" button
on Home and in Voice settings. One tap opens Ask and starts listening.
Nothing listens in the background, no always-on mic, no new account.

## Wake-word measurement plan (later spike, needs Ian's approval first)

1. Ian creates a free Picovoice Console account and trains "Hey IPA";
   Ian holds the AccessKey (never sent in chat).
2. Add `ai.picovoice:picovoice-android` + the keyword model file, behind an
   explicit opt-in toggle (off by default) in Voice settings.
3. On the TECNO Spark 50, measure over one day each: battery drain with the
   spotter on vs off (Battery settings / `adb shell dumpsys batterystats`),
   and count false triggers in normal use (log each detection with time).
4. Ship only if: drain is small enough for Ian to accept, and false
   triggers are rare (target: under 1 per day in normal home use). If
   either fails, keep the shortcut and record why.

## Still to test on the TECNO (laptop build, then on-device)

- Voice button with mic allowed / denied / "Don't ask again".
- Voice with no speech, with cancelling, and with mobile data off (the
  Google recognizer may need the network even with offline preferred).
- Continuous: talk → reply spoken → listens again; leave Ask → stops;
  TTS missing-data case (clear TTS data or use a phone without a voice).
- Long-press the IPA icon → "Talk to IPA" → Ask opens listening.
- Voice settings screen shows the right mic/level status.
- Web/laptop side still has no voice at all — Android only, unchanged.
