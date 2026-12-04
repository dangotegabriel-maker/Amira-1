const mockConnectAuth = jest.fn();
const mockConnectFirestore = jest.fn();
const mockConnectFunctions = jest.fn();
const mockConnectStorage = jest.fn();
jest.mock('firebase/app', () => ({ getApps: () => [], initializeApp: () => 'app' }));
jest.mock('firebase/auth', () => ({
  initializeAuth: () => 'auth', getReactNativePersistence: jest.fn(),
  connectAuthEmulator: (...args) => mockConnectAuth(...args),
}));
jest.mock('firebase/firestore', () => ({
  getFirestore: () => 'db', connectFirestoreEmulator: (...args) => mockConnectFirestore(...args),
}));
jest.mock('firebase/functions', () => ({
  getFunctions: () => 'functions', connectFunctionsEmulator: (...args) => mockConnectFunctions(...args),
}));
jest.mock('firebase/storage', () => ({
  getStorage: () => 'storage', connectStorageEmulator: (...args) => mockConnectStorage(...args),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({}));
const originalEnv = { ...process.env };
beforeEach(() => { jest.resetModules(); jest.clearAllMocks(); });
afterEach(() => { process.env = { ...originalEnv }; });
test('emulator mode routes all Firebase services to the same explicit host', () => {
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS = 'true';
  process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST = 'dev-machine';
  require('../firebaseService');
  expect(mockConnectAuth).toHaveBeenCalledWith('auth', 'http://dev-machine:9099');
  expect(mockConnectFirestore).toHaveBeenCalledWith('db', 'dev-machine', 8080);
  expect(mockConnectFunctions).toHaveBeenCalledWith('functions', 'dev-machine', 5001);
  expect(mockConnectStorage).toHaveBeenCalledWith('storage', 'dev-machine', 9199);
});
test('missing emulator host fails before any service can silently use production', () => {
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS = 'true';
  delete process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;
  expect(() => require('../firebaseService')).toThrow('EXPO_PUBLIC_FIREBASE_EMULATOR_HOST');
  expect(mockConnectAuth).not.toHaveBeenCalled();
  expect(mockConnectFirestore).not.toHaveBeenCalled();
  expect(mockConnectFunctions).not.toHaveBeenCalled();
  expect(mockConnectStorage).not.toHaveBeenCalled();
});
test('normal mode does not connect emulators', () => {
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS = 'false';
  require('../firebaseService');
  expect(mockConnectAuth).not.toHaveBeenCalled();
  expect(mockConnectFirestore).not.toHaveBeenCalled();
  expect(mockConnectFunctions).not.toHaveBeenCalled();
  expect(mockConnectStorage).not.toHaveBeenCalled();
});
