const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Firebase 10 needs its react-native entrypoint for Auth registration. Keep
// that compatibility workaround scoped to Firebase: React Native 0.88 itself
// requires package exports (including react-native/react-private-interface).
// Design preview (AMIRA_PREVIEW=1): swap services and session contexts for
// sample data so real screens can be rendered and screenshotted on the web.
const path = require('path');
const PREVIEW = process.env.AMIRA_PREVIEW === '1';
const previewTarget = (origin, moduleName) => {
  if (moduleName === '../../App' && origin.includes(`${path.sep}expo${path.sep}`)) return path.join(__dirname, 'preview', 'PreviewApp.js');
  if (moduleName === 'react-native-agora') return path.join(__dirname, 'preview', 'mocks', 'agora.js');
  if (!moduleName.startsWith('.')) return null;
  const target = path.resolve(path.dirname(origin), moduleName).replace(/\.js$/, '');
  const src = path.join(__dirname, 'src');
  if (target.startsWith(path.join(src, 'services') + path.sep) && !target.includes('__tests__') && !/(Store|callUiState|billingService)$/.test(target)) return path.join(__dirname, 'preview', 'mocks', 'services.js');
  if (target === path.join(src, 'context', 'UserContext')) return path.join(__dirname, 'preview', 'mocks', 'UserContext.js');
  if (target === path.join(src, 'context', 'MessageActivityContext')) return path.join(__dirname, 'preview', 'mocks', 'MessageActivityContext.js');
  return null;
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (PREVIEW) {
    const filePath = previewTarget(context.originModulePath, moduleName);
    if (filePath && !context.originModulePath.includes(`${path.sep}preview${path.sep}mocks${path.sep}`)) return { type: 'sourceFile', filePath };
  }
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
