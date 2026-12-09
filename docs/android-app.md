# Installable Android app

Amira can be installed on an Android phone like any other app, with its own
icon. No QR code or laptop is needed to open it. Small changes (screens, text,
colours, logic) reach installed phones automatically the next time the app is
opened.

## One-time setup (Windows, in the Amira-1 folder)

1. Get the latest code: `git checkout main` then `git pull`.
2. Install packages: `npm install`.
3. Sign in to Expo with the account that owns the **gabsads** project:
   `npx eas-cli@latest login`.

## Build the app (when native parts change)

Run `npm run app:build`. It uploads the project to Expo, builds in the cloud
(about 10 to 20 minutes) and prints a link and QR code. Open the link on the
phone, download the APK and tap it to install. Android may ask to allow
installs from the browser the first time.

A new build is only needed when a native piece changes: a new package with
native code, a permission, the icon, the splash screen, or `app.json` native
settings. When that happens, raise `version` in `app.json` (for example
1.0.0 to 1.0.1) before building, because updates only go to phones whose app
has the same version.

## Send an update (everyday changes)

Run `npm run app:update`. Installed phones download it when the app opens and
restart into it within a few seconds; if the download is slow, it applies on
the next launch.

## What gets uploaded

`.easignore` decides which files go to Expo. It includes the local `.env`
(public `EXPO_PUBLIC_*` values only) and `google-services.json`, and leaves out
`functions/` secrets, `.local/`, logs, research and design images, and the
local `android/` folder (Expo regenerates it from `app.json`). Never put
server secrets (Agora certificate, Paystack secret key) in `.env`.

Local development with `npx expo start` and the development build is unchanged.
