# Remote NMC 2.1

Android 8+ APK with the controller embedded in a hardened WebView. It opens the event application's own password page inside the app and persists its HttpOnly session cookie. It does not open Custom Tabs, require ChatGPT sign-in, or embed a password or service-access token. Version 2.1 updates version 2.0 with the same application ID and signing key.

The new package `vn.nmc.hotrosukien.remote.sites` can coexist with the old Vercel Remote. It is not an in-place update to the old APK, whose signing key is not available in this checkout. Build with `android/build.ps1` after provisioning a Windows JDK 17, Android platform 35 and build-tools 35 under `work/android-tools`. Signing material is kept in ignored `.sites-runtime/android-signing`, and its password is protected with Windows DPAPI. Retain those files for future signed updates on this machine.

APK verification includes Java compilation, DEX generation, manifest/package inspection, zip alignment and v2/v3 signature verification. An actual Android device or emulator is still needed to verify its installed login flow.
