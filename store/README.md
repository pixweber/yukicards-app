# Store release (M9)

Files here: `listing.md` (store texts en + fr), `privacy-answers.md` (Play Data safety, Apple App Privacy,
age rating, review notes), `play-icon-512.png`. The app icons are drawn by `make icons` (`scripts/make-icons.py`).

Builds made by EAS (`preview`, `production`) use **https://www.yukicards.net** (`eas.json` `env`), whatever
`.env.local` says. `app.config.ts` fails a preview or production build whose API URL is not https.
Local builds keep `.env.local`; `make android-prod` installs a release build on the USB phone against production.

## Once

1. `npm install -g eas-cli` (or let the `make` targets use `npx eas-cli`), then `eas login` and `eas init`
   (writes `extra.eas.projectId` into `app.json`; push notifications need it too).
2. `make eas-env`: copies the Google/Facebook sign-in IDs from `.env.local` to the EAS preview and production environments.
3. Production server (`../yuki-cards` `.env.local` on the server):
   - `MOBILE_ANDROID_CERT_FINGERPRINTS`: SHA-256 of the **Play app signing key** and of the EAS upload key
     (Play Console › Test and release › App integrity; `eas credentials` for the upload key).
   - `MOBILE_IOS_APP_ID`: `TEAMID.com.yukicards.app`.
   - Today `/.well-known/assetlinks.json` and `apple-app-site-association` return 404 until those are set.
4. Google sign-in: add an Android OAuth client with the Play signing SHA-1. Facebook: add the Play signing key hash.
5. Push: FCM credentials (`eas credentials` › Android › Google service account / FCM V1) and an APNs key (EAS creates it for iOS).

## Each release

```bash
make check
make build-preview      # optional: APK against production, install it on a phone and try it
make build-android      # .aab for Play
make build-ios          # .ipa for the App Store
make submit-android     # Play internal testing track, as a draft (the very first .aab must be uploaded by hand)
make submit-ios         # App Store Connect / TestFlight
```

`autoIncrement` (with `appVersionSource: remote`) bumps the build number on each production build.
Bump `version` in `app.json` for a new store version.

## Before the first submission

- [ ] Privacy policy on the web describes the app (tokens in the keychain, the phone's speech recognition,
      microphone, push token, account deletion in the app) and names the operator, contact and retention periods.
- [ ] Web page to delete an account (Play's "Delete account URL").
- [ ] Demo account on production for App Review.
- [ ] Screenshots and the Play feature graphic.
- [ ] Apple Guideline 1.2: a way to report a public deck (user-generated content).
- [ ] Web sign-in for Sign in with Apple accounts (AGENTS.md §4 "Still to do" 1).
