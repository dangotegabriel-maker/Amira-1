const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Firebase 10 needs its react-native entrypoint for Auth registration. Keep
// that compatibility workaround scoped to Firebase: React Native 0.88 itself
// requires package exports (including react-native/react-private-interface).
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isFirebase = moduleName === 'firebase'
    || moduleName.startsWith('firebase/')
    || moduleName.startsWith('@firebase/');
  return context.resolveRequest(
    isFirebase ? { ...context, unstable_enablePackageExports: false } : context,
    moduleName,
    platform,
  );
};

module.exports = config;
