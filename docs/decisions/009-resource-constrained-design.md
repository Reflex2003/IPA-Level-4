
# ADR-009: Resource-Constrained Design

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will be designed to operate efficiently within the
hardware resources currently available.

The architecture must consider CPU, RAM, storage, network bandwidth,
battery usage, and USB storage limitations.

Resource-heavy functionality should be isolated, optimized, or made
optional where practical.

---

## Why This Decision Was Made

The primary development environment is not a high-end workstation.

The current hardware includes:

- HP 348 G5 laptop.
- Intel Core i5-8265U processor.
- 8 GB RAM.
- Intel UHD Graphics 620 integrated graphics.
- SSD storage.
- 16 GB USB flash drive for Project Zero.

These limitations are not temporary details.

They are part of the initial engineering environment and should
influence architectural decisions.

---

## Resource Awareness

IPA should consider the following resources:

### CPU

Heavy processing should not unnecessarily consume the entire CPU.

### RAM

Services should avoid keeping unnecessary data or processes in
memory.

### Storage

Large dependencies, caches, logs, models, and temporary files must be
managed carefully.

### Network

Features should avoid unnecessary network traffic.

### USB Storage

Project Zero has a limited 16 GB storage capacity.

### Mobile Resources

Android devices have their own CPU, RAM, battery, storage, and
background-execution limitations.

---

## Lightweight-First Principle

When multiple technologies can provide similar functionality, the
lighter reasonable option should be preferred during initial
development.

This does not mean choosing the weakest technology available.

It means avoiding unnecessary resource consumption.

---

## Component Resource Profiles

Major components should eventually have documented resource
requirements.

A component may be classified as:

### Lightweight

Can operate comfortably on the current hardware.

### Moderate

Uses noticeable resources but remains practical.

### Heavy

Requires significant CPU, RAM, storage, or network resources.

### Optional Heavy

Useful functionality that should only run when sufficient resources
are available.

---

## Heavy Workloads

Heavy workloads should not automatically run continuously.

Possible strategies include:

- On-demand execution.
- Scheduled execution.
- Local resource checks.
- Optional services.
- External processing when appropriate.
- Smaller models or lightweight implementations.
- Temporary resource allocation.

---

## RAM Management

The 8 GB RAM limit requires careful service management.

IPA should avoid unnecessarily running many heavy services
simultaneously.

For example:

```text
Lightweight Services
      |
      +----> Run continuously
      |
      v
Heavy Services
      |
      +----> Start when required
      |
      v
Release Resources
```

---

## Storage Management

Storage usage should be monitored.

Important storage consumers may include:

- Dependencies.
- Logs.
- Cache files.
- Temporary files.
- Models.
- Assets.
- Project Zero packages.

The system should avoid allowing logs and caches to grow without
limits.

---

## Project Zero Storage Strategy

The 16 GB USB drive should prioritize:

1. Essential IPA runtime components.
2. Portable configuration.
3. Required scripts.
4. Essential documentation.
5. Required assets.
6. Diagnostics.
7. Logs within controlled limits.
8. Optional components only when space permits.

Large files should remain on the host when they are not required for
portability.

---

## CPU and GPU Considerations

The integrated Intel UHD Graphics 620 should not be treated as a
dedicated AI accelerator.

Graphics-intensive or compute-heavy workloads must therefore be
evaluated realistically.

CPU-based processing may be preferred for lightweight workloads.

Heavy AI workloads may require optimization, reduced model sizes,
external processing, or future hardware upgrades.

---

## Mobile Resource Management

Android devices introduce additional constraints.

IPA should consider:

- Battery usage.
- Background restrictions.
- Network usage.
- Mobile storage.
- CPU and RAM limits.
- Android permissions.
- Device-specific limitations.

Long-running mobile functionality should be designed carefully.

---

## Resource Monitoring

IPA should eventually monitor relevant resources where practical.

Possible metrics include:

- CPU utilization.
- RAM usage.
- Storage usage.
- Network availability.
- USB free space.
- Device battery state.
- Service resource consumption.

This information may later be used for adaptive behaviour.

---

## Adaptive Behaviour

Where practical, IPA may adjust functionality based on available
resources.

For example:

```text
Resources Available
       |
       v
Full Capability Mode
```

```text
Resources Limited
       |
       v
Reduced Capability Mode
```

The system should clearly identify when a feature is unavailable due
to resource limitations.

---

## Trade-offs

Resource-constrained design may require:

- More optimization.
- Longer processing times.
- Smaller models.
- Fewer simultaneously running services.
- Additional monitoring.
- Reduced functionality in some environments.

These trade-offs are acceptable because efficient operation is a core
project requirement.

---

## Future Hardware Upgrades

Additional hardware may eventually be introduced.

However, new hardware should improve capability rather than become a
requirement caused by inefficient architecture.

Before requesting an upgrade, the project should determine whether
the limitation can reasonably be solved through optimization.

---

## Consequences

The architecture must prioritize:

- Efficient components.
- Controlled resource usage.
- Modular workloads.
- On-demand heavy processing.
- Storage management.
- Resource monitoring.
- Portable deployment.

Performance should be measured rather than assumed.

---

## Principle

> If IPA needs a 64 GB RAM server just to turn on a light, we built it
> wrong.
