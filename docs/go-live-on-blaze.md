# Putting Amira on the real Firebase server (Blaze)

Until now Amira's backend only ran on the local emulators on the development PC.
On the Blaze plan the same backend can run on the real project, `amira-db680`.
All steps run from the project folder in PowerShell.

## One-time setup
1. Install the Firebase CLI if needed: `npm install -g firebase-tools`
2. Sign in with the Google account that owns the project: `firebase login`
3. In the Firebase console, make sure **Firestore** has a database and **Storage** is set up
   (Storage > Get started). The deploy script says so if either is missing.

## Deploy
```
.\scripts\firebase-deploy.ps1 Check
.\scripts\firebase-deploy.ps1 Deploy
```
`Deploy` runs the backend tests first and stops if any fail. It then deploys Firestore
rules and indexes, Storage rules, and all Cloud Functions. Running it again is safe.

Secrets that are not set yet are saved as `not-configured`. The features that need them
answer "temporarily unavailable" instead of failing the deploy:

| Feature | What to add | Command |
| --- | --- | --- |
| Video calls | Agora App ID and App Certificate | `SetAgoraAppId -Value <id>` then `SetSecret -Name AGORA_APP_CERTIFICATE` |
| Buying Credits and VIP | Paystack secret key (`sk_test_` first) | `SetSecret -Name PAYSTACK_SECRET_KEY`, and `EXPO_PUBLIC_PAYSTACK_CHECKOUT=true` in `.env` |
| Chat translation | Enable the Cloud Translation API on the project | Google Cloud console > APIs > Cloud Translation API > Enable |

Run `Deploy` again after adding a secret.

## Point the app at the real server
```
.\scripts\firebase-deploy.ps1 UseLive     # real server
.\scripts\firebase-deploy.ps1 UseLocal    # back to the emulators
```
Restart Expo with `npx expo start --clear` after switching. Accounts made on the
emulators do not exist on the real server, so sign up again.

## What works on a fresh project
- Gifts use the starter catalogue in `functions/src/giftCatalog.js` until a
  `giftConfig/current` document is saved.
- Levels, rewards and message pricing fall back to their built-in defaults.
- VIP plans stay hidden until a `vipConfig/current` document is saved, because
  their prices are real money.
