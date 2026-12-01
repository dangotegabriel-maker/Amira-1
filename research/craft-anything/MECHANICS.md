# Cherry mechanics investigation

The original main Dart program was extracted unchanged from config.armeabi_v7a.apk to capture/package/libapp.so and opened with core_target_open in Deep mode. SHA-256: f8565c35500842a1f5106bf966016fa7fd9e6df93cc480077767ccf4eff08ea2.

The existing build is an offline analysis report. Business formulas, numeric defaults and their function addresses remain unresolved. String addresses below are data addresses, not function addresses.

## Exact observed values

| Feature | Original literal | String address | Function/rule status |
| --- | --- | --- | --- |
| Default call price | get:defaultCallPrice2 | 0x354b54 | Unresolved; numeric default unknown |
| Call pricing | callPrice | 0x536634 | Unresolved; rate, unit and rounding unknown |
| Balance warning | Insufficient diamond balance and the call will be disconnected soon | 0x51226c | Unresolved; threshold and grace period unknown |
| RTC credentials | rtcToken | 0x4670cc | Unresolved; lifetime unknown |
| Messaging | sendMessageToPeer | 0x4ff304 | Unresolved; retry and delivery guarantees unknown |
| Payments | createOrderSuccess | 0x624a1c | Unresolved; verification and crediting unknown |
| Settings | _updateUserSettingsData@15065589 | 0x352b24 | Unresolved; update behavior unknown |
| Do not disturb | key.settings.notDisturbMode | 0x56218c | Unresolved; default unknown |
| Chat controls | chat_settings_pin / chat_settings_mute / chat_settings_clear_history | 0x395e6c / 0x43542c / 0x4d2efc | Identifiers only |

The blocking message at 0x49d14c says: "After adding him in, this user will be blocked. They will not be able to send you any messages. You can restore them in your 'Personal Center - Settings - Block List'". This is confirmed message text, not verified enforcement code.

Source: evidence/decompilation.json. Both native_strings_find pages were read (104 matches). Evidence IDs: ev_6f5146461ac92c36fa5b286ce7f16645edf3a813fc44c547c13c43606724e3ff and ev_e2217ae787de439a1b128d5cdeb4bfad6d9433e89a3b324312cfd4396ed40f32.

## References and awaited pseudocode results

Explicit xref queries at 0x354b54, 0x51226c, 0x4ff304, 0x352b24, 0x536634, 0x624a1c, 0x56218c and 0x49d14c returned no references. Absence does not prove non-use. Function search found no business functions matching callPrice, sendMessageToPeer, Settings or createOrder.

The settings-related WebSettingsHostApiImpl string at 0x5bdf14 has a reference from 0x28d3a4. Following that reference with native_function_pseudocode returned function_not_found because it is non-executable memory.

All four pseudocode calls were awaited and read:

| Address | Result | Meaning |
| --- | --- | --- |
| 0x74c000 | _kDartVmSnapshotInstructions; fallback pseudo-C | Ghidra could not disassemble. Snapshot boundary, mostly inline assembly; not established business logic. Evidence ev_c8b96c84c592145dd73912adba331cc0643584663c7bea786a31f89a767f9ea5 |
| 0x74c06c | sub_74c06c; fallback pseudo-C | Ghidra could not disassemble. Runtime-region stub reads r10+0x38 and r10+0x268, sets r4=1, calls pointer at r10+0x100, restores r0. These offsets and 1 are not business constants. Evidence ev_55b2f78bea84259eff8fd5797946c07f1f314983a84a1b08d727493912245973 |
| 0x752dd0 | function_not_found | Probe near isolate instruction export; no behavior established |
| 0x28d3a4 | function_not_found | Data reference, not executable code |

The runtime stub's outgoing reference query found no resolved edges. The built-in inventory reports 30,211 candidates, stripped local symbols and 215 unresolved indirect jumps. Candidate count is not a count of verified Dart methods. Fallback limitations include assumed calling conventions, approximate conditions, missing types and untranslated instructions.

## Build integration and unfinished work

build.py includes this sheet in the generated report and links the saved evidence. No speculative values are substituted. The requested function-backed mechanics implementation remains incomplete: a working Dart AOT object-pool/code mapping or matching symbols/source is needed to identify and decompile the business functions. Server-controlled rules also require server evidence.
