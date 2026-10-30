# Remote NMC Sites 2.0

Android 8+ APK for the private ChatGPT Sites Remote. It opens the controller in an Android Custom Tab so ChatGPT/Google sign-in stays in the trusted browser and shares its existing sign-in. The APK does not contain credentials or a Sites service-access token. Install Chrome or another Custom Tabs browser and sign in using a ChatGPT account allowed on the Site.

The new package `vn.nmc.hotrosukien.remote.sites` can coexist with the old Vercel Remote. It is not an in-place update to the old APK, whose signing key is not available in this checkout. Build with `android/build.ps1` after provisioning a Windows JDK 17, Android platform 35 and build-tools 35 under `work/android-tools`. Signing material is kept in ignored `.sites-runtime/android-signing`, and its password is protected with Windows DPAPI. Retain those files for future signed updates on this machine.

APK verification includes Java compilation, DEX generation, manifest/package inspection, zip alignment and v2/v3 signature verification. An actual Android device or emulator is still needed to verify its installed login flow.
