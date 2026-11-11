
# 4. Supported Communication Methods

### 4.1 HTTP

HTTP may be used for:

- Sending commands.
- Requesting device information.
- Accessing local services.
- Exchanging structured data.
- Communicating with APIs.

### 4.2 WebSockets

WebSockets may be used for:

- Real-time communication.
- Device status updates.
- Live notifications.
- Persistent connections.
- Interactive interfaces.

### 4.3 USB

USB may be used for:

- Initial device setup.
- Debugging.
- File transfers.
- Development connections.
- Device diagnostics.

### 4.4 Android Debug Bridge

ADB is currently available in the development environment.

It may be used for:

- Android debugging.
- Device inspection.
- Testing.
- Development automation.

For the mobile web Control Centre, `npm run android:link` creates a fixed-port ADB reverse tunnel to `127.0.0.1`. The helper chooses one unique USB device when available, refuses ambiguous USB targets, verifies the mapping, and never prints serials or endpoints. IPA still requires PIN sign-in. `npm run android:unlink` removes the mapping. This is a developer link, not the future authenticated device synchronization protocol.

ADB is not intended to become the only communication mechanism.

### 4.5 Local Network

Local-network communication remains a future option; the current IPA HTTP server listens only on loopback and is not reachable directly over Wi-Fi or Ethernet.

Possible configurations:

- Home Wi-Fi.
- Laptop hotspot.
- Compatible local network.
- Other authorized network environments.

---

## 5. Network Independence

IPA must not assume that devices always use the same IP address.

Network addresses may change because of:

- DHCP assignments.
- Router restarts.
- Hotspot changes.
- Network switching.
- Moving between locations.

Configuration and device discovery must therefore be handled separately
from core assistant logic.

Hard-coded network addresses should be avoided.

---

## 6. Online and Offline Communication

### Online Mode

When internet access is available, IPA may use:

- External APIs.
- Online AI services.
- Remote integrations.
- Information retrieval services.

### Offline Mode

When internet access is unavailable, IPA should retain selected local
capabilities:

- Local commands.
- Local automation.
- Local device communication.
- Local configuration.
- Local interface access.
- Portable operations where supported.

Internet-dependent features must report when they are unavailable.

---

## 7. Device Discovery

The communication system should eventually support device discovery.

A device profile may contain:

- Device identifier.
- Device name.
- Device type.
- Network address.
- Connection method.
- Authentication status.
- Available capabilities.
- Current connection status.

Discovery must not automatically grant permission to control a device.

---

## 8. Message Structure

IPA services should exchange structured messages.

A conceptual message may contain:

- Message identifier.
- Sender.
- Receiver.
- Message type.
- Timestamp.
- Payload.
- Authentication information.

Example conceptual message:

```json
{
  "message_typ::chatgpt-content-reference{index="1"}

al example, not an implemented protocol.

---

## 9. Reliability

Communication failures must be handled gracefully.

The system should eventually support:

- Connection timeouts.
- Reconnection attempts.
- Error reporting.
- Device availability checks.
- Message validation.
- Duplicate message protection where required.

A disconnected device should not crash the entire assistant.

---

## 10. Security

Communication security must include:

- Authentication.
- Authorization.
- Protected credentials.
- Input validation.
- Secure configuration.
- Restricted device permissions.

Sensitive commands must not be accepted from unknown devices.

Network connectivity does not equal authorization.

---

## 11. Project Zero Communication

Project Zero must be designed to operate in different environments.

It should eventually support:

- Localhost operation.
- Compatible local network connections.
- Portable configuration.
- Runtime detection.
- Optional internet access.

The USB must not depend on the original laptop's network address.

Portable deployment must be tested on another compatible computer.

---

## 12. Communication Priorities

Development priorities:

1. Establish basic laptop services.
2. Establish reliable local network communication.
3. Connect the Spark 50.
4. Integrate the A03 Core.
5. Introduce structured messaging.
6. Add authentication.
7. Introduce real-time communication.
8. Test network failure handling.
9. Test Project Zero communication.

---

## 13. Current Status

**Status:** Communication architecture documented.

The communication methods and design principles have been defined.

Implementation and protocol selection will be documented after the
foundation and security requirements have been reviewed.

---

## Final Principle

> Communication must be reliable, secure, and independent of any single cable, network, or device.
