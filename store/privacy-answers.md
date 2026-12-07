# Google Play "Data safety" and Apple "App Privacy" answers

Based on what the app and the API actually do (checked 2026-12-07): no analytics, crash reporting or advertising SDK.
The Facebook SDK is login only (app events off, no advertising ID, `AD_ID` permission blocked). Nothing is sold or used for tracking.

## Data collected

| Data | Play category / Apple type | Why | Optional? | Linked to the user |
|---|---|---|---|---|
| Email address | Personal info › Email / Contact info › Email | Account management, sign-in, practice reminder emails | Needed only for an account (guests can practise without one) | Yes |
| Display name | Personal info › Name / Contact info › Name | Account, leaderboard | Account only | Yes |
| User ID (Google, Facebook or Apple account ID) | Personal info › User IDs / Identifiers › User ID | Sign-in | Only with social sign-in | Yes |
| Voice recordings | Audio › Voice or sound recordings / User content › Audio data | App functionality: stored with each practice answer so the learner can replay it | Optional: the microphone is used only when the learner says an answer | Yes |
| Photos | Photos and videos › Photos / User content › Photos | Pictures the learner adds to their own cards and covers | Optional | Yes |
| Decks and cards | App activity › Other user-generated content / User content › Other | The learner's own decks | Optional | Yes |
| Practice history (answers, results, time, points, streak) | App activity › App interactions / Usage data › Product interaction | Progress, spaced repetition, leaderboard | Account only (guest answers are not saved) | Yes |
| Push token | Device or other IDs / Identifiers › Device ID | Daily reminder notifications | Optional: only after turning reminders on | Yes |

Not collected: location, contacts, financial info, health, browsing history, advertising ID.

## Play questions

- Is all data encrypted in transit? **Yes** (HTTPS only).
- Can users ask for their data to be deleted? **Yes**: Profile › Delete account in the app.
- **Delete account URL** (required by Play): a web page where people can ask for deletion without the app. *Blocked until the web app has a delete-account page (AGENTS.md §4 "Still to do" 2).*
- Data shared with third parties: **No**. Google, Facebook, Apple and the speech/TTS providers act as service providers, which Play does not count as sharing.

## Apple questions

- Used to track you: **No** (no tracking, no ATT prompt).
- Every type above: "Data linked to you", purpose **App Functionality** (and the email also for **Developer's communications** if reminder emails count as marketing; they are opt-in practice reminders, so App Functionality is enough).
- Speech recognition runs on the phone's own recognizer (Apple SFSpeechRecognizer on iOS); Apple handles that under its own terms.

## Age rating

- Play (IARC questionnaire): Education, no violence, no sexual content, no gambling. **User interaction: yes** (public decks and display names on the leaderboard are visible to others). **Shares location: no.** **Digital purchases: no.**
- Apple: "Unrestricted web access" No; "User-generated content" Yes, so Apple will expect a way to report objectionable content and block users (Guideline 1.2). *Open question for the owner: public decks are user-generated, and the app has no report button yet.*

## App Review notes (Apple) / App access (Play)

> Practice works without an account: open the Decks tab, pick a deck, tap Practice.
> To see signed-in features (My decks, deck management, reminders), sign in with:
> email: *(owner to create on www.yukicards.net)*  password: *(…)*
> The app asks for microphone and speech recognition only when you tap the "Say it" button during practice.
> Account deletion: Profile › Delete account.
