# Signed Android Release Builds

By default, GitHub Actions builds a Debug APK when signing secrets are not configured. Adding a release keystore lets users install updates over an existing APK without losing local app data.

## 1. Generate a Keystore

Run this once locally with Java `keytool`:

```bash
keytool -genkey -v -keystore ibadah-quest-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ibadahquest
```

Keep the `.jks` file safe outside the git repository.

## 2. Encode the Keystore as Base64

On Windows PowerShell:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("ibadah-quest-release.jks")) | Set-Clipboard
```

On macOS or Linux:

```bash
base64 -w 0 ibadah-quest-release.jks
```

## 3. Add GitHub Repository Secrets

Open **Settings -> Secrets and variables -> Actions** in GitHub and add these four secrets:

1. `ANDROID_KEYSTORE_BASE64`: Base64 string of `ibadah-quest-release.jks`
2. `ANDROID_KEYSTORE_PASSWORD`: Store password you entered in `keytool`
3. `ANDROID_KEYSTORE_ALIAS`: `ibadahquest` (or the alias you chose)
4. `ANDROID_KEY_PASSWORD`: Key password you entered in `keytool`

Once these secrets are saved, the `Build Mobile Apps` workflow automatically signs `Ibadah-Quest-Android.apk` as a release build (`assembleRelease`).
