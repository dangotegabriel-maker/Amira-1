// A new sign-up and the auth listener both try to create users/{uid}. Whichever
// loses sees a rules-denied update; neither may fail the sign-in.
let mockStore = {};
let mockDenyExistingSet = true;
const mockUpdateDoc = jest.fn(async (ref, patch) => { mockStore[ref.path] = { ...mockStore[ref.path], ...patch }; });
jest.mock('firebase/app', () => ({ getApps: () => [], initializeApp: () => 'app' }));
jest.mock('firebase/auth', () => ({
  initializeAuth: () => ({ currentUser: { uid: 'u1', email: 'x@y.z' } }), getReactNativePersistence: jest.fn(),
  getAuth: () => ({ currentUser: { uid: 'u1', email: 'x@y.z' } }),
}));
jest.mock('firebase/firestore', () => ({
  getFirestore: () => 'db',
  doc: (_db, col, id) => ({ path: `${col}/${id}` }),
  getDoc: async ref => ({ exists: () => Boolean(mockStore[ref.path]), data: () => mockStore[ref.path] }),
  setDoc: async (ref, data) => {
    if (mockStore[ref.path] && mockDenyExistingSet) throw Object.assign(new Error('denied'), { code: 'permission-denied' });
    mockStore[ref.path] = { ...mockStore[ref.path], ...data };
  },
  updateDoc: (...args) => mockUpdateDoc(...args),
  serverTimestamp: () => 'ts', deleteField: () => 'del', increment: n => n, onSnapshot: jest.fn(), runTransaction: jest.fn(),
}));
jest.mock('firebase/functions', () => ({ getFunctions: () => 'functions' }));
jest.mock('firebase/storage', () => ({ getStorage: () => 'storage' }));
jest.mock('@react-native-async-storage/async-storage', () => ({}));

const load = () => require('../firebaseService');
beforeEach(() => { jest.resetModules(); mockStore = {}; mockUpdateDoc.mockClear(); });

test('sign-up adds its Account ID when the auth listener created the profile first', async () => {
  const { dbService, auth } = load();
  auth.currentUser = { uid: 'u1', email: '123@accounts.amira.app' };
  mockStore['users/u1'] = { uid: 'u1', username: '' };
  await dbService.createOrPatchNewProfile('u1', { accountId: '123', loginEmail: '123@accounts.amira.app', username: 'Guest_1', isGuest: true, authProvider: 'quick' });
  expect(mockStore['users/u1']).toMatchObject({ accountId: '123', loginEmail: '123@accounts.amira.app', username: 'Guest_1', authProvider: 'quick' });
  expect(mockUpdateDoc.mock.calls[0][1]).not.toHaveProperty('wallet');
});

test('profile load succeeds when the sign-up created the profile first', async () => {
  const { dbService, auth } = load();
  auth.currentUser = { uid: 'u1', email: '123@accounts.amira.app' };
  const realGetDoc = require('firebase/firestore').getDoc;
  let first = true;
  require('firebase/firestore').getDoc = async ref => {
    if (first) { first = false; mockStore['users/u1'] = { uid: 'u1', accountId: '123' }; return { exists: () => false, data: () => undefined }; }
    return realGetDoc(ref);
  };
  const profile = await dbService.ensureUserProfile({ uid: 'u1', email: '123@accounts.amira.app' });
  expect(profile.uid).toBe('u1');
});
