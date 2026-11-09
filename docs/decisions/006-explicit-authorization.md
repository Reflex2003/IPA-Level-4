
# ADR-006: Explicit Authorization for Actions

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will require explicit authorization before performing
sensitive or potentially destructive actions.

The ability to technically perform an action does not automatically
grant IPA permission to perform it.

IPA must distinguish between:

- Understanding a command.
- Having the capability to execute it.
- Being authorized to execute it.

---

## Why This Decision Was Made

IPA is intended to control devices, automate tasks, and interact with
the user's environment.

Some actions may have consequences beyond simply returning information.

Examples include:

- Sending messages.
- Deleting files.
- Changing system settings.
- Controlling connected devices.
- Executing automation workflows.
- Installing or removing software.
- Accessing sensitive information.
- Triggering physical devices.

A system that blindly executes every recognized command would create
unnecessary risk.

---

## Authorization Principle

IPA should evaluate an action before executing it.

Conceptually:

```text
User Request
     |
     v
Command Understanding
     |
     v
Capability Check
     |
     v
Authorization Check
     |
     v
Risk Evaluation
     |
     v
Execute or Refuse
```

---

## Action Risk Levels

Actions should be classified according to their potential impact.

### Low Risk

Actions that normally have minimal consequences.

Examples:

- Checking system status.
- Reading non-sensitive information.
- Displaying time.
- Checking device connectivity.

These may normally execute without additional confirmation when the
user is already authorized.

### Medium Risk

Actions that change state but are generally reversible.

Examples:

- Starting an automation.
- Changing a non-critical setting.
- Opening an application.
- Sending a non-sensitive notification.

Depending on context, these may require confirmation.

### High Risk

Actions that may cause significant or irreversible consequences.

Examples:

- Deleting important files.
- Sending sensitive information.
- Changing security settings.
- Executing powerful system commands.
- Performing physical-device actions with safety implications.

These should require stronger authorization.

---

## Confirmation

When confirmation is required, IPA should clearly describe the
intended action before executing it.

Example:

```text
IPA:
"This will delete the selected files. Continue?"
```

IPA should not hide important consequences behind vague confirmations
such as:

```text
"Are you sure?"
```

The user should understand what will happen.

---

## Authentication vs Authorization

These concepts must remain separate.

### Authentication

Determines who is making the request.

### Authorization

Determines whether that person is permitted to perform the action.

Conceptually:

```text
Authentication
      |
      v
Who are you?
      |
      v
Authorization
      |
      v
What are you allowed to do?
```

---

## Voice Commands

Voice recognition alone must not automatically be treated as proof of
authorization for high-risk actions.

Speech recognition determines what was said.

Speaker verification may help determine who said it.

Sensitive actions may require additional confirmation depending on
their risk.

---

## Device Authorization

A connected device must not automatically receive permission to
perform every available IPA operation.

Device authorization should be independently managed.

For example:

```text
Device Capability
        +
Device Authorization
        +
Action Authorization
        =
Allowed Action
```

---

## Failure Behaviour

If IPA cannot establish sufficient authorization, it should refuse the
action safely.

It should explain the reason when appropriate.

Example:

> "I can perform that action, but this device or request is not
> authorized for it."

IPA must not attempt the action first and check authorization later.

---

## Automation

Automated workflows must follow the same authorization principles as
manual commands.

An automation should not gain more authority simply because it is
running automatically.

Each automation must operate within its configured permissions.

---

## Logging

Important authorization decisions should be logged.

Logs may include:

- Requested action.
- Target device.
- Risk level.
- Authorization result.
- Execution result.
- Failure reason.

Sensitive credentials or secrets must never be written to logs.

---

## Benefits

- Reduced accidental actions.
- Better security.
- Clearer user control.
- Safer automation.
- Safer voice interaction.
- Easier auditing.
- Better separation of capabilities and permissions.

---

## Trade-offs

Additional authorization checks may make some interactions slower.

Frequent confirmations may also become annoying for low-risk actions.

The system should therefore avoid unnecessary confirmation while still
protecting sensitive operations.

---

## Consequences

IPA must maintain clear rules for:

- Who may issue commands.
- Which devices are trusted.
- Which capabilities are available.
- Which actions require confirmation.
- Which actions must always be refused.

These rules should be documented and tested as the system grows.

---

## Principle

> IPA should be powerful enough to act, but disciplined enough to ask
> before it crosses a line.
