// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
    expoConfig,
    prettierConfig,
    {
        // Generated from the web app by scripts/sync-i18n.mjs.
        ignores: ['dist/*', 'android/*', 'ios/*', 'src/i18n/messages/web/*'],
    },
]);
