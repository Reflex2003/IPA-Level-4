# Project One: Device Overview

**Status:** Implemented as part of the user-triggered read-only device overview. This document records its original scope; physical verification still needs a real device.

## Lengo

Kuongeza page ya ndani yenye maelezo safe ya laptop na Android mobile node, ili mwenye IPA ajue vifaa viko ready kabla ya kutumia features zingine.

## Vitu itaonyesha

| Eneo | Maelezo safe |
| --- | --- |
| Laptop | Mfumo wa laptop, Node.js iko ama haiko, ADB iko ama haiko |
| Android mobile node | Model ya simu, Android version, connection status, storage ya jumla na free space |
| Check time | Saa ya mwisho mtu alibonyeza kucheck |

## Privacy na safety

- Mtu lazima abonyeze **View device info** ndio check ianze.
- Hakuna info itaonekana automatically page ikifunguka.
- Haitachukua contacts, messages, photos, files, location, accounts, notifications, serial number, IP address, port, pairing code, ama token.
- Itatumia read-only Android checks pekee.
- Hakuna command ya kubadilisha settings ama ku-control simu.
- Data itaonekana kwa dashboard tu; haitahifadhiwa kwa disk kwa hii phase.

## Acceptance checks

1. Page ikifunguka haicheck simu yenyewe.
2. Button ikibonyezwa inaonyesha `Checking` kwanza.
3. Ikiwork, inaonyesha maelezo safe kwa lugha rahisi.
4. Iki fail, inaonyesha error na next step safe.
5. Screen na responses hazionyeshi private endpoint ama raw identifier.
6. Hakuna data personal inasomwa ama kuhifadhiwa.

## Haiko ndani ya Project One

- Ku-control apps ama settings za simu
- Kutuma messages
- Kuinstall app kwa simu
- Kuona data personal
- Cloud, account, ama service ya kulipa
