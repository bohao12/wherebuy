# Android phone collector

WhereBuy has a local Android accessibility module for a **fixed Shopee Singapore collection sequence**, separate from the computer-browser agent. The phone's Shopee login stays inside Shopee; no password or cookie transfer is required.

This is experimental. English labels and card grouping have not been validated against a physical phone's Shopee screens. A successful build or rule test does not establish that Shopee permits or accepts automated claims. Lazada phone support is not implemented. The user's intended test device runs Android 17; physical compatibility and permission prompts remain untested.

## Install and try

This requires an Android build of WhereBuy. Expo Go, web and iOS cannot load this service.

1. Install Shopee Singapore and log in normally. Use English for the first test.
2. Install the WhereBuy Android build produced below.
3. Open **Settings → Collect on your Android phone** in WhereBuy.
4. Read the disclosure and enable **I understand and allow this screen access**. Open accessibility settings and enable **WhereBuy voucher collection**, then return to WhereBuy. Enabling the service alone does not start a run.
5. Leave automatic claims off initially. Press **Start phone discovery**. Keep the phone unlocked and Shopee visible.
6. WhereBuy opens Shopee and attempts the recognised navigation sequence. A floating **WhereBuy · Stop** button stays available. Leaving Shopee or locking the phone stops the run.
7. Return to WhereBuy Settings to see observations and the stop reason. If navigation is unsupported, try starting with a voucher page already open in Shopee. Voucher text does not need to be manually copied.
8. After discovery works, enable automatic claims to attempt at most five vouchers. Success needs the same unique voucher card to change to an explicit owned state.

## Build locally

Use Android Studio's Java runtime and SDK. Set `JAVA_HOME` and `ANDROID_HOME` for your terminal. The first build can download Gradle, SDK/NDK components and Maven dependencies. The current generated build uses minimum API 24 and compile/target API 36.

```powershell
cd frontend
npm ci
npm run android:generate
cd android
.\gradlew.bat :wherebuy-phone:testDebugUnitTest
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=2
```

The ARM64 APK is generated at `frontend/android/app/build/outputs/apk/release/app-release.apk`. The Expo template signs this local test build with a development key; it is not a production release. A release build bundles JavaScript and does not need Metro. Use another supported architecture for a non-ARM64 device.

Connect a phone, enable USB debugging and accept the computer's debugging prompt, then install with Android SDK's `adb install -r <APK path>`. Debugging and accessibility permission require interaction on the phone. Alternatively, transfer the APK and use the phone's normal installation flow.

For iterative development, `npm run android -- --device --port 8082` builds/installs a debug app with Metro. Port 8081 may already be occupied by the static web preview.

Generated `frontend/android/` is ignored. Source is under `frontend/modules/wherebuy-phone/`, autolinked by Expo. `plugins/withAndroidBuildCompatibility.js` pins Gradle 8.13 because this installed React Native plugin includes Foojay 0.5, incompatible with Gradle 9. Revisit the pin when upgrading React Native.

## Fixed sequence and bounds

- Only `com.shopee.sg` is targeted. Each run starts explicitly in WhereBuy.
- Navigation labels: `Me`, `My Vouchers`, then `Get More Vouchers`, `More Vouchers`, `Voucher Centre` or `Voucher Center`. Visible voucher cards can be read immediately.
- Claim labels: exact `Claim`, `Collect`, or their `now`/`voucher` variants. No generic confirmations, redemption, purchase actions or coordinate taps.
- Candidates must be visible, accessible cards with voucher terminology and a benefit. Image-only offers, other languages, inaccessible controls and ambiguous identities may be skipped.
- At most five claim attempts, three scrolls and 60 seconds per run. Navigation and claims have bounded confirmation waits.
- Claims are reserved before clicking and never retried during the same run. Missing or ambiguous confirmation stops the run as unknown.
- Stop button, app switch, phone lock, password/login screen, recognised verification and checkout screen all stop the run.
- No remote commands, AI-selected actions, automation disguises or verification solvers.

## Results and privacy

The service reads the visible accessibility tree only during a run. Password and editable-field text are excluded from collected labels. It retains at most 100 voucher observations in process memory, without screenshots, cookie export or screen-content upload. Android process termination loses the results and does not automatically resume collection.

Phone observations appear in the Settings collector card, separately from backend browser tasks and History. Terms remain unverified and **do not contribute to guaranteed savings**. The existing optimizer can be reused when complete validated rules are available. Claim collection alone is not product comparison or checkout verification.

## Validation and remaining work

JVM rule tests cover repeated/ambiguous vouchers, bounded attempts, same-card confirmation, stable identity, sensitive-screen barriers and rejected purchase/redemption labels. Native build validation checks the Expo bridge, service and manifest. Physical-device tests are still needed for screen exposure, navigation, the overlay, lifecycle interruptions and actual claim results.

On this development computer, the native module compiled, all four JVM rule tests passed, and an ARM64 test APK built successfully. Frontend type checks, web export and the end-to-end web demo also passed. No real shopping account was used in these automated tests.

Establish a device/app-version coverage matrix before advertising support. Production distribution also needs privacy and store-policy review. Google Play distinguishes deterministic automation from autonomous accessibility agents; pressing Start is not by itself proof of policy compliance.

References: [Android accessibility services](https://developer.android.com/guide/topics/ui/accessibility/service), [Expo local modules](https://docs.expo.dev/modules/get-started/), [Google Play accessibility policy](https://support.google.com/googleplay/android-developer/answer/10964491?hl=en).
