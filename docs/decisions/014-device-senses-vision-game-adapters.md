# ADR-014: Reported device capabilities and shared vision/game boundaries

## Status

Accepted — foundation implemented on 2026-11-11; hardware adapters remain pending.

## Context

IPA is growing from a laptop-only assistant toward trusted device nodes, camera vision, photography, and game assistance. Existing hardware and OS APIs expose different abilities and permissions. ADB connectivity alone cannot establish a device's trust, camera support, screen capture support, or authorization.

## Decision

- Keep device identity/trust, connection state, reported capability, and action authorization as separate fields.
- Use explicit capability states and only mark hardware supported after an adapter reports it.
- Route vision use cases through one expiring, explicitly authorized vision-session boundary; photography and game observation are adapters over that shared boundary.
- Keep game modes unavailable until their actual vision, strategy/skill, input, verification, trust, and resource dependencies are present.
- Do not retain camera frames by default. The browser photo helper uses explicit local still capture/save; Android camera capture and game input are not enabled by this architecture foundation.
- Keep ADB as the current development/diagnostic bridge, not the permanent trust system or product protocol.

## Alternatives considered

- Infer camera and game capabilities from phone model: rejected because APIs, firmware, permissions, and device variants differ.
- Treat paired ADB as authorization for all device actions: rejected because connection and permission are different security facts.
- Build independent camera pipelines for games and photography: rejected because it duplicates provider and privacy boundaries.

## Consequences

The current device profile reports Android capabilities as unknown until discovery exists. The browser preview and local pixel-metric helper remain separate from the shared provider until a browser/device adapter is integrated. Semantic photography analysis, Android camera control, and gameplay control remain unimplemented and unavailable. Hardware checks must label live results separately from mocked adapter tests.
