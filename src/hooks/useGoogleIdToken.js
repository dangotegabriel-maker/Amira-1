// Google sign-in opens the phone's own Google account picker. It uses the
// native Google Sign-In module, so it works in the installed app (EAS build),
// not in Expo Go. Firebase needs the app's signing SHA-1 on its Android app.

// The Web client ID is public: it identifies the app to Google, it is not a secret.
const DEFAULT_WEB_CLIENT_ID = '528428934640-taoiu31lp997g77vf4m7tded8kphfeio.apps.googleusercontent.com';

export const googleWebClientId = () => process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || DEFAULT_WEB_CLIENT_ID;

let native;
const loadNative = () => {
  if (native !== undefined) return native;
  try {
    const module = require('@react-native-google-signin/google-signin');
    module.GoogleSignin.configure({ webClientId: googleWebClientId() });
    native = module;
  } catch (_) {
    native = null; // Expo Go and tests: the native module is not there.
  }
  return native;
};

export const googleSignInError = (error) => {
  const statusCodes = native?.statusCodes || {};
  if (error?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return 'Google Play services is needed for Google sign-in on this phone.';
  return error?.message || 'Please try again.';
};

export const useGoogleIdToken = () => {
  const available = Boolean(loadNative());
  // Resolves to the Google ID token, or null if the person closed the picker.
  const getIdToken = async () => {
    const module = loadNative();
    if (!module) throw new Error('Google sign-in works in the installed Amira app, not in Expo Go.');
    const { GoogleSignin, isSuccessResponse } = module;
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Forget the last choice so the account picker always shows.
    await GoogleSignin.signOut().catch(() => undefined);
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;
    const token = response.data?.idToken;
    if (!token) throw new Error('Google did not return an identity token.');
    return token;
  };
  return { configured: true, available, ready: true, getIdToken };
};
