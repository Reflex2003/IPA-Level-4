# IPA Pending Changes — Approved 2026-12-01

Batch Ian approved on 2026-12-01. This doc is the record only; implementation
is tracked separately. Nothing in this batch is finished by this doc alone.

## The batch

1. **Bigger avatar** — avatar larger on Android; it currently comes up small
   on Ian's phone.
2. **Premium minimalistic redesign** — cleaner, premium, minimal look for
   the app (Android + web).
3. **Home search** — search on the Home screen.
4. **Photo icons** — photo-based icons (replacing plain icons where agreed).
5. **Themes 77–83** — seven new theme backgrounds:
   - 77 Mombasa Coast
   - 78 Nairobi Night
   - 79 Maasai
   - 80 Coffee
   - 81 Midnight / Galaxy
   - 82 Green Gold
   - 83 Lake Victoria Sunset
   - Assets: 720×1280 JPEGs in `public/theme-*.jpg` and
     `android-app/app/src/main/res/drawable-nodpi/theme_*.jpg`.
     Theme wiring (picker entries, palette, defaults) is still to do.
6. **Ideas 38–47** — IPA keyboard, screen reader, photo memories, offline
   maps, study mode, code helper, voice cloning, family sharing, smart
   alarm, receipt photo.
7. **Ideas 57–76** — lock-screen widget, smartwatch, call summariser,
   SMS reader, M-PESA tracker, matatu times, college timetable, assignment
   reminders, voice notes, study alarm, weather, news, football scores,
   music, camera helper, flashlight, find my phone, battery/data saver,
   weekly backup.
8. **IR ideas 48–56 (TECNO Spark 50 only)** — TV/AC/decoder/fan remotes,
   smart remote, voice remote, IR timer, learn remote, home mode.
   Only the Spark 50 has the IR blaster; not for the A03.
9. **Phase 6 Spike 2** — next step of Phase 6 (run GGUF models directly in
   IPA without Ollama; Android llama.cpp AAR, web wllama WASM).
10. **DeepSeek provider** — add DeepSeek as a model provider alongside the
    existing ones.
11. **Avatar tap opens CV site** — tapping the avatar opens Ian's CV site.
    Done in commit `26790f0` (Android + web).
12. **Phone folder copy (transfer, NOT code)** — copy the whole
    `C:\IPA-Level-4` folder from Ian's HP laptop to the phone's local
    storage, everything included, nothing removed. 199 MB
    (209,033,045 bytes), 1,515 files, 629 folders. Confirm the phone's
    free space before copying.

## Status

- Item 11 done (`26790f0`).
- Item 5 assets done (this commit); wiring pending.
- Everything else: approved, not yet built. Discuss/order before building.
