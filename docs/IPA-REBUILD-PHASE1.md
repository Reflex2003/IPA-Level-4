# IPA Rebuild — Phase 1 Design Note: Tailscale / Network Manager + Device Permissions

**Date:** 2026-12-01 · **Devices:** TECNO Spark 50 4G (phone) · HP 348 G5 Windows laptop
**Scope:** design only. No code was changed for this note except this file.
**Rule that governs everything below:** IPA never takes a capability silently.
Every capability needs Ian's explicit approval, per capability, at the moment it is
first needed — and a denial must leave IPA working, just without that capability.

---

## 1. Exit node — verified verdict (web-checked 2026-12-01)

**Yes — Ian's plan works, with two conditions.**

An exit node is a device in your Tailscale network (tailnet) that advertises the
default routes `0.0.0.0/0` and `::/0`. Any device in the same tailnet that selects
it sends **all of its internet traffic through that device first**, like a VPN:
websites see the exit node's public IP, and the local Wi-Fi / mobile network only
sees encrypted traffic to the exit node. By default (no exit node selected)
Tailscale only carries traffic *between your own devices*; your browsing still
leaves through whatever network you are on.

What the phone needs:

1. Tailscale app installed on the phone, signed in to the **same Tailscale account**
   as the laptop (same tailnet).
2. On the phone, in the Tailscale app: **Exit node → select the laptop** ("Use exit
   node"). Nothing switches on by accident — three separate opt-ins are required:
   the laptop advertises itself as an exit node, it is approved in the Tailscale
   admin console, and the phone selects it.
3. Optional: "Allow LAN access" on the phone if Ian still wants to reach devices
   on the local network he is physically on while the exit node is active
   (otherwise local-LAN access is blocked while using the exit node).

Can an Android phone use a Windows laptop as exit node? **Yes.** Windows is a
supported exit-node platform (advertise via the Tailscale tray menu:
**Exit Node → Run as exit node**, then approve it in the admin console at
login.tailscale.com/admin/machines → machine → **Edit route settings → Use as
exit node**). Android is a supported exit-node *client* (select it under the
phone app's Exit node menu). Sources: Tailscale exit-node docs as summarised by
tailscaleguide.com and hourlyvps.com, and XDA's exit-node walkthrough.

**Limits Ian must know (not invented — these are the documented caveats):**

- The laptop must be **on and awake** while the phone uses it. Windows routes
  exit-node traffic in userspace; if the laptop sleeps, shuts down, or loses
  internet, the phone loses its internet route until it disconnects the exit node.
- The phone's internet will be **slower** than a direct connection: all traffic
  goes phone → Tailscale → laptop → internet, and the laptop's upload speed
  becomes the bottleneck.
- This gives Ian the **laptop's internet / public IP**, not the laptop's files or
  workspace by itself. Reaching the laptop's IPA workspace is a separate step
  (Phase 3, below) — it rides on the same tailnet, but it is not automatic.
- Exit nodes are available on Tailscale's free Personal plan.
- The phone can also *be* an exit node, but that is not needed here and is not
  planned — the laptop is the exit node; the phone is the client.

---

## 2. Phased plan

### Phase 1 — Standalone phone (do first, ship first)
Each device is a complete IPA node on its own. The phone keeps its own memory,
tasks, history, settings and local model endpoint (Termux Ollama at
`http://127.0.0.1:11434`). It works fully offline for local commands
(`status`, `remember:`, `find:`, `task:`, `help`) and with a local model when one
is reachable. No laptop, no Tailscale, no cloud is required for Phase 1 to be
useful. Success = Ian can use IPA on the phone alone, with nothing else running.

### Phase 2 — Model picker
Wire the existing model-manager (laptop service) and the Android Settings →
Models screen to the same idea: a named model list (Ollama / OpenAI / Gemini /
OpenRouter), one default, per-task routes (general, coding, research, reasoning,
vision, device, automation, lightweight), and a tested connection before use.
Cloud models stay **opt-in per message** (the Android app already does this with
its "Allow this message to use the selected cloud model" checkbox; the laptop
`model-manager.route()` already refuses cloud models unless `allowRemote` is
explicitly passed). No silent cloud fallback — if no permitted local model is
available, IPA says so instead of quietly sending the message to the cloud.

### Phase 3 — Link devices via Tailscale
Optional linking, both directions, on the same tailnet:

- **Phone → laptop workspace:** phone reaches the laptop IPA service over its
  Tailscale IP (`100.x.x.x`), not over the public internet. This replaces the
  current USB-only Workspace WebView (`http://127.0.0.1:3114`, see §5).
- **Laptop → phone workspace:** laptop reaches the phone's IPA node over the
  phone's Tailscale IP, same rules, only while Ian has approved it.
- **Exit node (internet via laptop):** as §1 — independent of workspace linking.
  Ian can use the exit node without linking workspaces, and can link workspaces
  without using the exit node. Two separate toggles, two separate approvals.

Linking must be: explicit pairing (Ian approves the link on both ends or from one
trusted screen), encrypted in transit (Tailscale WireGuard), and revocable in one
tap. A linked device that is revoked behaves as if it never existed — no cached
access.

### Phase 4 — Device software / hardware abilities
IPA gains abilities on a connected device only through the permission model in
§4. Order of work: read-only status first (battery, network, model status),
then media/files the user picks, then hardware the user triggers (camera photo,
mic, Bluetooth scan), then — only with a separate, explicit approval —
actions that change something (send a message, change a setting, control a
device). Each ability is a small, named capability with its own approval; there
is no "give IPA everything" switch.

### Phase 5 — Voice wake
See §6. Wake-word ("Hey IPA") is a Phase 5 item, not Phase 1. It needs a
separate design decision (on-device keyword spotter vs. always-on recogniser,
battery cost, and a hardware/privacy review) before any code is written.

---

## 3. Network fallback order (design target)

Intended order when IPA needs a model / a linked device:

```
1. LOCAL LAN / loopback   — same device (127.0.0.1) or same Wi-Fi LAN (192.168.x.x / 10.x.x.x)
2. TAILSCALE              — peer's 100.x.x.x Tailscale IP on the same tailnet
3. OTHER PATH             — only a path Ian has explicitly configured and approved
                            (e.g. USB link helper, or an HTTPS endpoint he typed in).
                            There is no automatic "other path" today.
4. OFFLINE                — local on-device commands only; IPA says what is
                            unavailable instead of failing silently or phoning home.
```

Rules: prefer the cheapest private path first; never jump to a public/cloud path
because a private one failed; a failed transport is reported, not hidden.

> **Discrepancy to fix in code (flagged, not fixed here):** the current
> `network-manager.js` `snapshot()` prefers `TAILSCALE` when authenticated
> (`preferredTransport: TAILSCALE`), falling back to `LOCAL`. That is the
> reverse of the order above. The intended order is LOCAL first because it is
> faster and works when Tailscale is down. The manager should be changed so
> `preferredTransport` / `activeTransport` follow §3, with Tailscale kept as
> the remote path. The `state` values (`available` / `degraded` /
> `unavailable`) and the `CONNECTING` state while Tailscale is `Starting`
> are already correct and should be kept.

---

## 4. Exit-node setup — plain steps for Ian's devices

### On the HP laptop (Windows) — make it the exit node
1. Install Tailscale from tailscale.com/download, sign in with Ian's Tailscale
   account. Keep the laptop plugged in; set Windows sleep to "Never" while
   plugged in (Settings → System → Power), or the exit node dies when it sleeps.
2. Right-click the Tailscale icon in the system tray → **Exit nodes → Run exit
   node**. (CLI alternative: `tailscale set --advertise-exit-node`.)
3. Approve it: open login.tailscale.com/admin/machines on any device, find the
   laptop, **… → Edit route settings → check "Use as exit node" → Save**.
4. Check: `tailscale status --json` on the laptop should show the laptop
   advertising `0.0.0.0/0` (the existing `network-manager.js` already reports
   this as `tailscale.exitNode.advertised`).

### On the TECNO Spark 50 (Android) — use the laptop's internet
1. Install Tailscale from the Play Store, sign in with the **same** Tailscale
   account as the laptop.
2. In the Tailscale app: tap **Exit node → select the laptop** (it appears by
   its hostname). Turn Tailscale on.
3. Test: with the laptop on, turn the phone's exit node on, then check the
   phone's public IP in a browser — it should match the laptop's public IP.
   Turn the exit node off ("None") to go back to normal.
4. If the phone loses internet while the exit node is on: first check the laptop
   is awake and online; if it is not, set the phone's exit node back to "None".
   IPA must never auto-re-enable the exit node after Ian turns it off.

---

## 5. Permission model — per-capability approval

Two layers, both required. Neither layer may silently grant the other.

### Layer A — Android OS permissions (phone, already partly in the app)
The app declares permissions in `AndroidManifest.xml` and must request the
dangerous ones at runtime, at the moment of use. What exists today
(`MainActivity.java`, verified by reading the file):

| Capability | Android permission | When IPA asks | If denied |
|---|---|---|---|
| Microphone (voice input) | `RECORD_AUDIO` | When Ian taps "Continuous conversation" or Voice | Toast "Microphone permission was not granted." Voice stays off; typing still works |
| Camera (photo / WebView video) | `CAMERA` | When Ian takes a photo, or when the Workspace WebView (127.0.0.1:3114 only) requests video capture | Photo / video request is denied; rest of IPA works |
| Bluetooth (paired-device list) | `BLUETOOTH_CONNECT` (API 31+) | When Ian taps "Check paired devices" | Toast "Android did not grant Bluetooth device access." / "Bluetooth permission was not granted." |
| Internet / network state | `INTERNET`, `ACCESS_NETWORK_STATE` | Install-time (normal permissions, no prompt) | N/A — required for any model call |
| Files / photos | via system picker / `FileProvider` (photo capture) | When Ian chooses a photo | No file access; IPA never scans storage on its own |

Gaps to close (not in the app yet): no `POST_NOTIFICATIONS` request flow, no
storage/media read permission flow for any future "read my files" ability, and
no in-app Permissions screen listing what is granted / denied / revocable.
Each future ability must add its own row to this table before it ships.

### Layer B — IPA device-permission model (laptop service, already exists)
`src/core/device-permission-model.js` (61 lines) — a per-device level system,
default `view-only`, with `setLevel / getLevel / revoke / restore / allows /
audit`. Levels, lowest → highest:

| Level | Adds (capabilities) |
|---|---|
| `view-only` (default for every device) | `status.read`, `device.info.read`, `device.capabilities.read` |
| `interactive` | + `vision.status.read` |
| `apps` | + `game.status.read` |
| `files` | + `system.inspect`, `media.read` |
| `device-management` | + `device.mesh.read`, `device.mesh.write` |
| `maximum-authorized` | + `entertainment.read`, `news.read`, `knowledge.graph.read`, `knowledge.graph.write` |

Rules for the rebuild:

1. **Default is `view-only`.** A newly linked device can only be *seen* (status,
   info, capabilities). Nothing else is implied.
2. **Raising a level is an explicit user action** (Ian taps it, per device, per
   level), recorded in the audit log with a timestamp. There is no auto-escalation
   and no "remember this device as trusted" that silently widens access later.
3. **Revocation is instant and total:** `revoke(deviceId)` makes `allows()` return
   `false` for every capability, even ones the level would otherwise grant.
4. **Denial is graceful:** if a capability is not allowed, IPA says which
   capability is missing and how to approve it — it does not retry silently, use
   a different capability to get the same data, or fall back to a cloud service.
5. **Layer A and Layer B are independent:** Android granting the mic does not
   grant IPA's `media.read`; IPA's `files` level does not bypass Android's
   runtime permission prompt. Both must be granted for the ability to work.
6. **No capability is granted by installing the app, by linking Tailscale, or by
   using the exit node.** Linking devices (Phase 3) grants network reachability
   only — not a single IPA capability.

### Permission list — what IPA asks for, in plain words
- **Microphone** — only while Ian is talking to IPA; never background listening
  until Phase 5 wake-word is separately approved.
- **Camera** — only when Ian takes a photo or starts a video call he initiated.
- **Bluetooth** — only to list / connect devices Ian picks.
- **Files & media** — only files Ian picks, or folders he explicitly grants
  (Phase 4); never a whole-storage scan.
- **Notifications** — only to tell Ian about IPA results he asked for (Phase 4+).
- **Network / Tailscale** — to reach Ian's own devices on his tailnet.
- **Location** — not requested. Tailscale does not need it; do not add it unless
  a specific feature needs it and Ian approves it.
- **Contacts / SMS / call logs** — not requested. Out of scope for Phase 1–3.

---

## 6. Voice — what is real vs what is missing

**Real, in the Android app today (`MainActivity.java`):**
- One-shot voice input via Android `RecognizerIntent` ("Voice" button;
  `EXTRA_PREFER_OFFLINE` set, so offline dictation depends on the phone's
  installed speech service).
- Continuous conversation: `SpeechRecognizer` + `RecognitionListener`, started
  only after `RECORD_AUDIO` is granted, with partial results, auto-restart on
  error, and spoken replies via `TextToSpeech`. It listens in a loop while Ian
  leaves it on, sends each recognised utterance as a message, and speaks the
  reply back.
- TTS speaker test on the Device tests page.

**Missing / not real:**
- **Wake-word is NOT implemented.** "Continuous conversation" is push-to-start
  (Ian taps the button); there is no "Hey IPA", no always-on listening, and no
  keyword spotter. Nothing listens when the toggle is off.
- **The web / laptop side has no voice at all** — no mic input, no speech
  recognition, no TTS in the web workspace. Voice is Android-only.
- Continuous voice uses Android's speech service (usually Google's); true
  offline recognition depends on the on-device speech pack being installed.
  That is a phone setting, not something IPA controls.

**Phase 5 shape (design only):** an on-device wake-word spotter, off by default,
enabled only by Ian's explicit approval, with a visible "listening for wake
word" indicator and a one-tap off switch. Battery and false-trigger behaviour
must be measured on the TECNO Spark 50 before it ships. No cloud wake-word
service.

---

## 7. What already exists vs what is missing

| Item | Status |
|---|---|
| `src/services/network-manager.js` (89 lines) | Exists. Runs `tailscale status --json`, reports `BackendState`, authenticated self, peers (without raw public keys), `exitNode {supported, advertised, selected}`, local interfaces, and `activeTransport` / `preferredTransport` / `state`. Tests in `test/network-manager.test.js` pass for the Tailscale-preferred, LOCAL-while-starting, and OFFLINE cases. See §3 for the one ordering fix needed. |
| `src/core/device-permission-model.js` (61 lines) | Exists. Six levels, per-device set/revoke/restore, `allows()` gate, audit event log. Needs: a UI to set levels, persistence across restarts (currently in-memory `Map`), and enforcement at every capability call site — the model alone does not block anything until call sites check `allows()`. |
| `src/core/model-manager.js` | Exists (skimmed). Providers Ollama / OpenAI / Gemini / OpenRouter; local-first routing; cloud only with explicit `allowRemote`; per-task routes; API keys via secret store. No change needed for Phase 1–2 beyond wiring the picker UI to it. |
| Android app — standalone node | Exists. Local memory/tasks/history (`LocalStore`), offline commands, Ollama endpoint `http://127.0.0.1:11434`, per-message cloud consent, encrypted API keys (Android Keystore). |
| Android app — Workspace WebView | Exists but **localhost-only**: loads `http://127.0.0.1:3114`, allows only `127.0.0.1` origins, opens `https` links in the external browser. It is a USB-link view of the laptop, not a remote view. |
| Android app — voice | Exists as push-to-start / continuous conversation (see §6). Wake-word missing. |
| Android app — permissions | Exists for mic / camera / Bluetooth (see §5 Layer A). No permissions screen, no notifications flow. |
| **Android Tailscale integration** | **NOT in the Android app.** Tailscale exists only in the laptop Node service (`network-manager.js`). The Android app has no Tailscale SDK / API call, no tailnet status display, no exit-node toggle, and no Tailscale-IP workspace address. Phase 3 must add it (most likely by driving the Tailscale Android app / system VPN state and pointing the workspace/model endpoints at the laptop's `100.x.x.x` address — not by bundling a VPN inside IPA). |
| **Wake-word** | **NOT implemented** (see §6). |
| **Cross-device sync / pairing** | **NOT implemented.** Settings screen says so explicitly: "Trusted multi-device pairing and encrypted IPA-to-IPA synchronization are not included yet." |
| **Cloud fallback** | Deliberately absent and must stay absent: `offlineAnswer()` returns "IPA does not fall back to a cloud model." |

---

## 8. Explicitly NOT done

- **No silent access.** No capability is used without Ian's explicit approval,
  on either layer (§5). No background mic/camera/location collection.
- **No remote control without approval.** Linking a device does not let IPA
  (or Ian from the other device) change settings, send messages, or control
  hardware on it until the relevant level/capability is approved.
- **No cloud fallback.** If the local model is unavailable, IPA says so. It
  does not quietly send the message to OpenAI / Gemini / OpenRouter.
- **No faking location or identity.** Tailscale exit node gives the laptop's
  real IP; it is not a tool for pretending to be somewhere else on other
  services.
- **No always-on listening** until Phase 5 wake-word is designed, approved, and
  measured.
- **No new account, no new subscription, no paid service** is required for
  Phases 1–3. Tailscale Personal is free for this use.

---

## 9. Next build steps (in order)

1. Fix `network-manager.js` preferred-transport order to §3 (LOCAL → TAILSCALE
   → other → OFFLINE) and add a test for it.
2. Persist `device-permission-model` levels + audit log to disk; enforce
   `allows()` at every capability call site; add a Permissions screen
   (Android + laptop) showing per-device level and per-capability state.
3. Phase 3: Android Tailscale status (read-only first: is Tailscale up, what is
   the laptop's `100.x.x.x` address), then a workspace address switch
   (`127.0.0.1:3114` → laptop Tailscale IP) behind Ian's approval, then the
   exit-node toggle surfaced in IPA (which opens / reflects the Tailscale app
   state — IPA does not silently flip the system VPN).
4. Phase 5: wake-word spike — measure an on-device spotter on the TECNO Spark 50
   before committing to it.
