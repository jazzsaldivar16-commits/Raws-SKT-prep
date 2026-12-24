# iOS Release Guide (Building from Windows via GitHub Actions)

This project is pre-configured with **Capacitor 8 (`@capacitor/ios`)**, version **2.1.0 (build 4)**, bundle ID **`com.rawssktprep.app`**, opaque 1024×1024 App Icon, 2732×2732 Splash screen, and `ITSAppUsesNonExemptEncryption = false`.

## 1. One-Time Apple Developer Setup
1. Enroll in the **Apple Developer Program** (https://developer.apple.com/programs/).
2. In **Certificates, Identifiers & Profiles**:
   - Register App ID: **`com.rawssktprep.app`**
   - Create an **Apple Distribution** certificate and export it as a `.p12` file with a password.
   - Create an **App Store Connect** provisioning profile for `com.rawssktprep.app` (`.mobileprovision`).
3. In **App Store Connect** (https://appstoreconnect.apple.com):
   - Create a new iOS App with bundle ID `com.rawssktprep.app` and name **RAWS SKT Prep**.
   - Go to **Users and Access → Integrations → App Store Connect API** and create a key with **App Manager** role (download the `.p8` file, note the **Key ID** and **Issuer ID**).

## 2. Host Your Privacy Policy (Free via GitHub Pages)
Push this repo to GitHub, then in **Repository Settings → Pages**, set Source to **Deploy from a branch** → `main` → `/docs`.  
Your Privacy Policy URL will be:
`https://<your-github-username>.github.io/<repo-name>/privacy.html`

## 3. Add GitHub Actions Secrets
In your GitHub repo under **Settings → Secrets and variables → Actions**, add:

| Secret Name | Value |
|---|---|
| `IOS_CERT_P12_BASE64` | Base64 of your Apple Distribution `.p12` (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("dist.p12"))`) |
| `IOS_CERT_P12_PASSWORD` | Password you chose when exporting `dist.p12` |
| `IOS_PROVISION_PROFILE_BASE64` | Base64 of your `.mobileprovision` file |
| `IOS_KEYCHAIN_PASSWORD` | Any random strong string (used for the temporary CI keychain) |
| `ASC_API_KEY_ID` | App Store Connect API Key ID |
| `ASC_API_ISSUER_ID` | App Store Connect Issuer ID |
| `ASC_API_PRIVATE_KEY` | Full contents of your `AuthKey_XXXX.p8` file |

## 4. Build & Upload to TestFlight
1. **Before Apple enrollment (optional smoke test):** Go to **Actions → iOS Build & TestFlight Upload → Run workflow**, keep `mode = verify_build`, and run it to verify the Xcode / Swift Package Manager project compiles cleanly on `macos-15` without needing any Apple certificates.
2. **After Apple enrollment & Secrets setup:** Go to **Actions → iOS Build & TestFlight Upload → Run workflow**, choose `mode = testflight` (keep **Upload signed IPA to TestFlight** checked).
3. Within ~5–10 minutes, version **2.1.0 (4)** will appear in **App Store Connect → TestFlight** ready for testing or App Store submission.
