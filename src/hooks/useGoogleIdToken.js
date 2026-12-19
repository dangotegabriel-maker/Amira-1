import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

// Google sign-in shows the phone's Google account picker. It needs the OAuth
// client IDs from Firebase (Authentication > Sign-in method > Google) and
// Google Cloud (an Android client with the app's signing SHA-1).
export const googleClientIds = () => {
  const shared = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';
  const web = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || shared;
  return {
    web,
    android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || web,
    ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || web,
  };
};

export const useGoogleIdToken = () => {
  const ids = googleClientIds();
  const configured = Boolean(ids.web || ids.android || ids.ios);
  const [request, , promptAsync] = Google.useIdTokenAuthRequest({
    clientId: ids.web || 'google-client-id-not-configured',
    webClientId: ids.web || undefined,
    androidClientId: ids.android || undefined,
    iosClientId: ids.ios || undefined,
  });
  // Resolves to the Google ID token, or null if the person closed the picker.
  const getIdToken = async () => {
    const result = await promptAsync();
    if (result?.type !== 'success') return null;
    const token = result.authentication?.idToken || result.params?.id_token;
    if (!token) throw new Error('Google did not return an identity token.');
    return token;
  };
  return { configured, ready: Boolean(request), getIdToken };
};
