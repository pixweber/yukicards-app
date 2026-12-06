// Social sign-in IDs from .env.local or EAS env vars (see .env.example). They are public values; the
// native SDKs get them at build time through app.config.ts, so changing them needs a new build.
export const socialConfig = {
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
    googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
    facebookAppId: process.env.EXPO_PUBLIC_FACEBOOK_APP_ID ?? '',
    facebookClientToken: process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN ?? '',
};
