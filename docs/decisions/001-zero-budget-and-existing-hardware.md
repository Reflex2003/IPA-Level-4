# ADR-001: Zero-Budget and Existing Hardware Strategy

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will initially be developed using existing hardware and
free software wherever reasonably possible.

The project will not depend on purchasing new hardware or paid
software during the initial development stages.

---

## Existing Hardware

The initial development environment includes:

- HP 348 G5 laptop
- TECNO Spark 50
- Samsung Galaxy A03 Core
- 16 GB USB flash drive

These devices will form the initial IPA ecosystem.

---

## Why This Decision Was Made

The primary objective is to demonstrate how much functionality can be
built from existing resources before introducing additional costs.

This approach also forces the architecture to remain efficient.

If IPA can run on an 8 GB RAM laptop, we know we are not building a
system that requires a small data centre just to say "Good morning."

---

## Benefits

### Cost Control

Development can continue without requiring additional financial
investment.

### Resource Awareness

Hardware limitations encourage efficient architecture.

### Real-World Testing

The system is tested against the actual hardware available to the
user.

### Portability

The existing USB drive provides a practical starting point for
Project Zero.

### Learning

Working within limitations encourages understanding of the underlying
technology instead of simply buying a solution.

---

## Trade-offs

The zero-budget strategy introduces limitations.

These may include:

- Limited RAM.
- Integrated graphics.
- Limited USB storage.
- Older hardware.
- Reduced performance for heavy AI workloads.
- Limited capability on some Android devices.

These limitations must be documented rather than hidden.

---

## Future Hardware

Additional hardware may be introduced later if:

1. Existing hardware cannot reasonably perform a required function.
2. The new hardware provides significant architectural value.
3. The cost is justified.
4. The addition is documented.

Purchasing hardware is therefore an optimization decision, not a
requirement for basic development.

---

## Consequences

The architecture must prioritize:

- Lightweight components.
- Modular services.
- Efficient resource usage.
- Portable deployments.
- Clear capability boundaries.
- Incremental development.

---

## Principle

> Build with what we have. Understand what we build. Upgrade only when the system actually needs it.