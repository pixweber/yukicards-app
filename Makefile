# Yuki Cards mobile app. Run `make` to list the commands.
# Node 22 comes from nvm (.nvmrc); Android builds use the JDK 17 below, not the system Java.
.DEFAULT_GOAL := help
SHELL := /bin/bash

NVM := source $(HOME)/.nvm/nvm.sh >/dev/null && nvm use >/dev/null &&
JAVA_HOME ?= $(HOME)/.jdks/jdk-17.0.21.1+2
ANDROID_HOME ?= $(HOME)/Android/Sdk
ANDROID_ENV := JAVA_HOME="$(JAVA_HOME)" ANDROID_HOME="$(ANDROID_HOME)" PATH="$(JAVA_HOME)/bin:$(ANDROID_HOME)/platform-tools:$$PATH"
API_PORT ?= 8001
# Metro dev server port, unique to this project so it never clashes with other apps on this machine (8081 and 8082 are taken).
METRO_PORT ?= 8291

.PHONY: help install env sync-i18n start android android-rebuild android-release devices adb-reverse open-link screenshot signing-report check typecheck lint test format format-check doctor clean-native

help: ## Show available commands
	@awk 'BEGIN {FS = ":.*##"}; /^[a-zA-Z0-9_.-]+:.*##/ {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install dependencies (Node 22 via nvm)
	$(NVM) npm install

env: ## Create .env.local from .env.example if it is missing
	@test -f .env.local && echo ".env.local already exists" || (cp .env.example .env.local && echo "Created .env.local; check EXPO_PUBLIC_API_URL")

sync-i18n: ## Copy the web app's interface strings (../yuki-cards) into src/i18n/messages/web
	$(NVM) npm run sync-i18n

start: adb-reverse ## Start Metro for the installed development build
	$(NVM) npx expo start --dev-client --port $(METRO_PORT)

android: adb-reverse ## Build and install the development build on the connected Android device, then start Metro
	$(NVM) $(ANDROID_ENV) npx expo run:android --port $(METRO_PORT)

android-rebuild: ## After adding a native module or changing app.json plugins: regenerate android/, then build and install
	$(NVM) $(ANDROID_ENV) npx expo prebuild --platform android --clean --no-install
	$(MAKE) android

android-release: adb-reverse ## Build and install a release build on the connected Android device (no Metro)
	$(NVM) $(ANDROID_ENV) npx expo run:android --variant release

devices: ## List connected Android devices
	$(ANDROID_HOME)/platform-tools/adb devices -l

open-link: ## Open a link in the app on the USB phone, e.g. make open-link URL="yukicards://decks/4/practice?s=3-5"
	@test -n "$(URL)" || { echo 'Usage: make open-link URL="yukicards://leaderboard?board=streak"'; exit 1; }
	$(ANDROID_HOME)/platform-tools/adb shell am start -W -a android.intent.action.VIEW -d '"$(URL)"' com.yukicards.app

screenshot: ## Save a screenshot of the USB phone to screenshots/ (optional NAME=home gives screenshots/home.png)
	@mkdir -p screenshots
	@$(ANDROID_HOME)/platform-tools/adb get-state >/dev/null 2>&1 || { echo 'No Android device connected'; exit 1; }
	@file="screenshots/$${NAME:-screenshot-$$(date +%Y%m%d-%H%M%S)}.png"; \
		$(ANDROID_HOME)/platform-tools/adb exec-out screencap -p > "$$file" && echo "Saved $$file"

signing-report: ## SHA-1 / SHA-256 of the debug signing key (Google "Android" OAuth client, Facebook key hash)
	@test -f android/app/debug.keystore || { echo 'No android/ yet: run make android first'; exit 1; }
	@$(JAVA_HOME)/bin/keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android | grep -E 'SHA1:|SHA256:'
	@printf 'Facebook key hash: '; $(JAVA_HOME)/bin/keytool -exportcert -keystore android/app/debug.keystore -alias androiddebugkey -storepass android | openssl sha1 -binary | openssl base64

adb-reverse: ## Let a USB-connected phone reach the local API (8001) and Metro (8291) on this computer
	@$(ANDROID_HOME)/platform-tools/adb reverse tcp:$(API_PORT) tcp:$(API_PORT) >/dev/null 2>&1 \
		&& $(ANDROID_HOME)/platform-tools/adb reverse tcp:$(METRO_PORT) tcp:$(METRO_PORT) >/dev/null 2>&1 \
		&& echo "adb reverse: API $(API_PORT), Metro $(METRO_PORT)" \
		|| echo "No Android device connected (adb reverse skipped)"

check: ## Typecheck, lint, check formatting and run unit tests (run before declaring work done)
	$(NVM) npm run typecheck && npm run lint && npx prettier --check . && npm test

typecheck: ## TypeScript type check
	$(NVM) npm run typecheck

lint: ## ESLint (expo lint)
	$(NVM) npm run lint

test: ## Unit tests (Jest)
	$(NVM) npm test

format: ## Format all code with Prettier (4 spaces)
	$(NVM) npx prettier --write .

format-check: ## Fail if any file is not formatted
	$(NVM) npx prettier --check .

doctor: ## Check dependencies and config with expo-doctor
	$(NVM) npx expo-doctor

clean-native: ## Delete the generated android/ and ios/ folders (they are regenerated on the next build)
	rm -rf android ios
