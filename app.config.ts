import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json holds the configuration; this file adds what depends on the environment of the build.
 *
 * App links: when EXPO_PUBLIC_API_URL is an https site (EAS preview / production), links to its
 * practice pages and leaderboard open the app: Android App Links (verified through the site's
 * /.well-known/assetlinks.json) and iOS universal links (/.well-known/apple-app-site-association), both
 * served by the web app's MobileAppLinks. Development builds keep the yukicards:// scheme only.
 * The paths must match MobileAppLinks::PATHS in ../yuki-cards.
 *
 * Social sign-in (src/auth/social.ts): the Google and Facebook SDKs are configured only once their
 * IDs are set (.env.local or EAS env vars), and the sign-in screen hides a provider until then.
 * Sign in with Apple needs no ID (app.json: ios.usesAppleSignIn).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
    // eas.json gives preview and production builds https://www.yukicards.net. A store build that kept the
    // local http URL from .env.local could not reach any server, so fail the build instead.
    const profile = process.env.EAS_BUILD_PROFILE;
    if ((profile === 'production' || profile === 'preview') && !process.env.EXPO_PUBLIC_API_URL?.startsWith('https://')) {
        throw new Error(`EXPO_PUBLIC_API_URL must be an https URL for the ${profile} build (see eas.json).`);
    }

    const host = appLinkHost(process.env.EXPO_PUBLIC_API_URL);
    const base = config as ExpoConfig;

    return {
        ...base,
        plugins: [...(base.plugins ?? []), ...socialSignInPlugins()],
        ...(host
            ? {
                  ios: { ...base.ios, associatedDomains: [`applinks:${host}`] },
                  android: {
                      ...base.android,
                      intentFilters: [
                          {
                              action: 'VIEW',
                              autoVerify: true,
                              category: ['BROWSABLE', 'DEFAULT'],
                              data: [
                                  { scheme: 'https', host, pathPattern: '/decks/.*/practice' },
                                  { scheme: 'https', host, path: '/leaderboard' },
                              ],
                          },
                      ],
                  },
              }
            : {}),
    };
};

function appLinkHost(apiUrl: string | undefined): string | null {
    if (!apiUrl?.startsWith('https://')) return null;
    try {
        return new URL(apiUrl).host;
    } catch {
        return null;
    }
}

type Plugin = NonNullable<ExpoConfig['plugins']>[number];

function socialSignInPlugins(): Plugin[] {
    const plugins: Plugin[] = [];

    // iOS opens Google's sign-in through the iOS client's reversed ID (Android needs no plugin).
    const googleIosClient = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    if (googleIosClient) {
        plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosClient.split('.').reverse().join('.') }]);
    }

    // Login only: no app events, no advertising ID, no tracking prompt.
    const facebookAppId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;
    const facebookClientToken = process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN;
    if (facebookAppId && facebookClientToken) {
        plugins.push([
            'react-native-fbsdk-next',
            {
                appID: facebookAppId,
                clientToken: facebookClientToken,
                displayName: 'Yuki Cards',
                scheme: `fb${facebookAppId}`,
                isAutoInitEnabled: true,
                autoLogAppEventsEnabled: false,
                advertiserIDCollectionEnabled: false,
                iosUserTrackingPermission: false,
            },
        ]);
    }

    return plugins;
}
