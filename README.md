# Yuki Cards — mobile app

The React Native (Expo) app for Yuki Cards. It has the same features, look and API as the web app in `../yuki-cards`. Read **AGENTS.md** for the plan, design rules, API contract and workflow.

## Requirements

- Node ≥ 22.13 (`nvm use`, see `.nvmrc`)
- The Symfony web app running (`make serve` in `../yuki-cards`, port 8001)
- For a local Android build: JDK 17 in `~/.jdks` (the Makefile points at it) and the Android SDK in `~/Android/Sdk`

## Setup

```bash
make install       # npm install under Node 22
make env           # create .env.local (EXPO_PUBLIC_API_URL)
make sync-i18n     # copy the web app's interface strings
```

## Run

```bash
make android       # build + install the development build on the USB phone, then start Metro
make start         # later runs: start Metro (port 8291) for the installed development build
```

## Check

```bash
make check         # typecheck + lint + formatting (4 spaces) + unit tests
make doctor        # dependency and config health
make               # list every command
```
# yukicards-app
