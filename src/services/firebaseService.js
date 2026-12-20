import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  connectAuthEmulator,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  GoogleAuthProvider,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  linkWithCredential,
  onAuthStateChanged,
  signInWithCredential,
  signInAnonymously,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  increment,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  deleteField,
  serverTimestamp,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import {
  DEFAULT_EARNINGS,
  DEFAULT_HOST_STATUS,
  DEFAULT_WALLET,
  getLegacyCreditBalance,
  getLegacyMigrationPatch,
  normalizeUser,
} from '../models/userModel';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAVS5T2i7jW2cW8xX3xFE8Hgutb5V7Wj08',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'amira-db680.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'amira-db680',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'amira-db680.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '528428934640',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:528428934640:android:699be354d3fcf3c0bf6935',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

const getFirebaseAuth = () => {
  try {
    if (Platform.OS === 'web') {
      return getAuth(app);
    }

    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error) {
    if (error?.code === 'auth/already-initialized') {
      return getAuth(app);
    }
    throw error;
  }
};

export const auth = getFirebaseAuth();
export const db = getFirestore(app);

if (
  __DEV__ &&
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true'
) {
  const emulatorHost =
    process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;

  if (!emulatorHost) {
    throw new Error('Set EXPO_PUBLIC_FIREBASE_EMULATOR_HOST to your development computer hostname or LAN address.');
  }

  connectAuthEmulator(auth, `http://${emulatorHost}:9099`);
  connectFirestoreEmulator(db, emulatorHost, 8080);
  connectFunctionsEmulator(getFunctions(app, 'us-central1'), emulatorHost, 5001);
  connectStorageEmulator(getStorage(app, `gs://${firebaseConfig.storageBucket}`), emulatorHost, 9199);

  console.log(`DEV: Firestore emulator connected at ${emulatorHost}:8080`);
}

export { app, firebaseConfig, firebaseSignOut, onAuthStateChanged };

export const DEFAULT_USER_PROFILE = {
  uid: '',
  username: '',
  email: '',
  phone: '',
  profilePic: '',
  gender: '',
  dob: '',
  age: 0,
  role: '',
  isProfileComplete: false,
  countryCode: '',
  countryName: '',
  hostStatus: { ...DEFAULT_HOST_STATUS },
  wallet: { ...DEFAULT_WALLET },
  earnings: { ...DEFAULT_EARNINGS },
  hostProfile: {
    bio: '', interests: [], gallery: [], introVideoUrl: '',
    introVideoPath: '', rateTier: 'ENTRY', videoRateCredits: 2500,
  },
  settings: {
    doNotDisturb: false,
  },
  vip: { state: 'FREE', status: 'inactive', planId: null, startsAt: null, expiresAt: null },
  profileViewStats: { recentCount: 0, updatedAt: null },
  referralCode: '',
  referredBy: null,
  referralStats: { qualifiedCount: 0, pendingCount: 0, updatedAt: null },
  createdAt: null,
  updatedAt: null,
};

export const getWalletBalance = (profile = {}) => {
  return getLegacyCreditBalance(profile);
};

export const normalizeUserProfile = normalizeUser;

const requireAuthenticatedUser = (expectedUid) => {
  const user = auth.currentUser;
  if (!user?.uid) {
    throw new Error('No authenticated user found.');
  }
  if (expectedUid && expectedUid !== user.uid) {
    throw new Error('Authenticated user does not match the requested profile.');
  }
  return user;
};

const GENERIC_AUTH_ERROR_MESSAGE = 'Something went wrong. Please try again.';

const getAuthErrorMessage = () => GENERIC_AUTH_ERROR_MESSAGE;

export const formatPhoneToE164 = (phone) => {
  const rawPhone = String(phone || '').trim();
  if (rawPhone.startsWith('+')) {
    return `+${rawPhone.replace(/\D/g, '')}`;
  }

  let digits = rawPhone.replace(/\D/g, '');

  if (digits.startsWith('233')) {
    digits = digits.slice(3);
  }

  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return `+233${digits}`;
};

export const authService = {
  getErrorMessage: getAuthErrorMessage,
  formatPhoneToE164,
  loginWithPhone: async (phone) => {
    const formattedPhone = formatPhoneToE164(phone);
    const error = new Error('Phone sign-in is temporarily unavailable while native app verification is configured.');
    error.code = 'auth/phone-auth-unavailable';
    error.phone = formattedPhone;
    throw error;
  },
  verifyOTP: async () => {
    const error = new Error('Phone sign-in is temporarily unavailable.');
    error.code = 'auth/phone-auth-unavailable';
    throw error;
  },
  resendOTP: async (phone) => authService.loginWithPhone(phone),
  // Password accounts only (Account ID logins and email sign-ups).
  canChangePassword: () => Boolean(auth.currentUser?.email && auth.currentUser.providerData?.some((item) => item?.providerId === 'password')),
  changePassword: async (currentPassword, nextPassword) => {
    const user = auth.currentUser;
    if (!user?.email || !authService.canChangePassword()) throw new Error('This account does not use a password.');
    if (!currentPassword) throw new Error('Enter your current password.');
    if (typeof nextPassword !== 'string' || nextPassword.length < 8) throw new Error('Use at least 8 characters for your new password.');
    if (nextPassword === currentPassword) throw new Error('Choose a password different from your current one.');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await updatePassword(user, nextPassword);
    return { success: true };
  },
  // Quick login: a guest account with no email or password yet. The phone
  // keeps it signed in. Before logging out, the guest is asked to save an
  // email and password (or Google) so they can come back to it.
  createQuickAccount: async () => {
    const username = `Guest_${Math.floor(10000 + Math.random() * 90000)}`;
    const credential = await signInAnonymously(auth);
    await dbService.createOrPatchNewProfile(credential.user.uid, {
      username,
      isGuest: true,
      isProfileComplete: false,
      authProvider: 'quick',
    });
    return { success: true, user: credential.user, username };
  },
  isGuestSession: () => auth.currentUser?.isAnonymous === true,
  saveGuestLogin: async (email, password) => {
    const currentUser = requireAuthenticatedUser();
    if (!currentUser.isAnonymous) throw new Error('This account already has a login.');
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.endsWith('@accounts.amira.app')) throw Object.assign(new Error('Enter a valid email address.'), { code: 'auth/invalid-email' });
    if (typeof password !== 'string' || password.length < 8) throw Object.assign(new Error('Use at least 8 characters for your password.'), { code: 'auth/weak-password' });
    const result = await linkWithCredential(currentUser, EmailAuthProvider.credential(normalizedEmail, password));
    await dbService.updateUserProfile(result.user.uid, { email: normalizedEmail, isGuest: false, authProvider: 'email', updatedAt: serverTimestamp() });
    return { success: true, user: result.user };
  },
  saveGuestWithGoogle: async (idToken) => {
    const currentUser = requireAuthenticatedUser();
    if (!currentUser.isAnonymous) throw new Error('This account already has a login.');
    if (!idToken) throw new Error('Google did not return an identity token.');
    const result = await linkWithCredential(currentUser, GoogleAuthProvider.credential(idToken));
    const patch = { isGuest: false, authProvider: 'google', updatedAt: serverTimestamp() };
    if (result.user.email) patch.email = result.user.email;
    await dbService.updateUserProfile(result.user.uid, patch);
    return { success: true, user: result.user };
  },
  // Accepts an email address (email sign-ups) or the numeric Account ID.
  loginWithAccount: async (accountId, password) => {
    const raw = String(accountId || '').trim();
    if (raw.includes('@')) {
      if (!password) throw new Error('Enter your email and password.');
      const credential = await signInWithEmailAndPassword(auth, raw.toLowerCase(), password);
      return { success: true, user: credential.user };
    }
    if (/^amr-?/i.test(raw)) {
      const error = new Error('That is your public Amira ID. Log in with your Account ID or email instead.');
      error.code = 'amira/public-id';
      throw error;
    }
    const normalizedId = raw.replace(/\D/g, '');
    if (!normalizedId || !password) throw new Error('Enter your Account ID and password.');

    const credential = await signInWithEmailAndPassword(
      auth,
      `${normalizedId}@accounts.amira.app`,
      password,
    );
    const profile = await dbService.getUserProfile(credential.user.uid);
    if (String(profile?.accountId) !== normalizedId) {
      await firebaseSignOut(auth);
      throw new Error('Account details do not match.');
    }
    return { success: true, user: credential.user };
  },
  signUpWithEmail: async (email, password) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw Object.assign(new Error('Enter a valid email address.'), { code: 'auth/invalid-email' });
    if (normalizedEmail.endsWith('@accounts.amira.app')) throw Object.assign(new Error('Use your own email address.'), { code: 'auth/invalid-email' });
    if (typeof password !== 'string' || password.length < 8) throw Object.assign(new Error('Use at least 8 characters for your password.'), { code: 'auth/weak-password' });
    const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
    await dbService.createOrPatchNewProfile(credential.user.uid, {
      username: '',
      email: normalizedEmail,
      isGuest: false,
      authProvider: 'email',
      isProfileComplete: false,
    });
    return { success: true, user: credential.user };
  },
  sendPasswordReset: async (email) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw Object.assign(new Error('Enter the email you signed up with.'), { code: 'auth/invalid-email' });
    await sendPasswordResetEmail(auth, normalizedEmail);
    return { success: true };
  },
  loginWithGoogleToken: async (idToken) => {
    if (!idToken) throw new Error('Google did not return an identity token.');
    const credential = GoogleAuthProvider.credential(idToken);
    const result = await signInWithCredential(auth, credential);
    const existing = await dbService.getUserProfile(result.user.uid);
    if (existing) {
      const googleProfile = {
        isGuest: false,
        authProvider: 'google',
        updatedAt: serverTimestamp(),
      };
      if (!existing.username && result.user.displayName) googleProfile.username = result.user.displayName;
      if (result.user.email) googleProfile.email = result.user.email;
      if (!existing.profilePic && result.user.photoURL) googleProfile.profilePic = result.user.photoURL;
      await dbService.updateUserProfile(result.user.uid, googleProfile);
    } else {
      await dbService.createUserProfile(result.user.uid, {
        username: result.user.displayName || result.user.email?.split('@')[0] || '',
        email: result.user.email || '',
        profilePic: result.user.photoURL || '',
        isGuest: false,
        authProvider: 'google',
        isProfileComplete: false,
      });
    }
    return { success: true, user: result.user };
  },
  bindGoogleToken: async (idToken) => {
    const currentUser = requireAuthenticatedUser();
    const credential = GoogleAuthProvider.credential(idToken);
    const result = await linkWithCredential(currentUser, credential);
    await dbService.grantGoogleBindReward(result.user);
    return { success: true, user: result.user };
  },
  updateUserProfile: async (data) => {
    try {
      const user = auth.currentUser;
      if (user) {
        await updateProfile(user, data);
        return { success: true };
      }
      throw new Error("No authenticated user found.");
    } catch (error) {
      console.error("Firebase Update Profile Error:", error?.code || 'unknown');
      throw error;
    }
  },
  signOut: async () => {
    try {
      await firebaseSignOut(auth);
      return { success: true };
    } catch (error) {
      console.error("Firebase Sign Out Error:", error?.code || 'unknown');
      throw error;
    }
  }
};

export const dbService = {
  getUserProfile: async (uid) => {
    try {
      requireAuthenticatedUser(uid);
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      requireAuthenticatedUser(uid);
      if (userSnap.exists()) {
        return normalizeUserProfile(uid, userSnap.data(), auth.currentUser);
      }
      return null;
    } catch (error) {
      console.error("Firestore Get User Profile Error:", error?.code || 'unknown');
      throw error;
    }
  },
  updateUserProfile: async (uid, data) => {
    try {
      requireAuthenticatedUser(uid);
      const userRef = doc(db, 'users', uid);
      await setDoc(userRef, data, { merge: true });
      return { success: true };
    } catch (error) {
      console.log('FIRESTORE ERROR:', error?.code || 'unknown');
      throw error;
    }
  },
  updateHostAvailability: async (availability) => require('./hostConnectService').hostConnectService.setAvailability(availability),
  createUserProfile: async (uid, data = {}) => {
    try {
      const user = requireAuthenticatedUser(uid);
      const suppliedBalance = getWalletBalance(data);
      const canonicalInput = normalizeUserProfile(uid, {
        ...data,
        uid: user.uid,
        username: data.username || data.name || user.displayName || '',
        email: data.email || user.email || '',
        phone: data.phone || user.phoneNumber || '',
        profilePic: data.profilePic || data.photoURL || user.photoURL || '',
        wallet: {
          creditBalance: suppliedBalance,
          currency: data?.wallet?.currency || data.currency || 'GHS',
        },
      }, user);
      const newUser = {
        ...DEFAULT_USER_PROFILE,
        ...data,
        uid: canonicalInput.uid,
        username: canonicalInput.username,
        email: canonicalInput.email,
        phone: canonicalInput.phone,
        profilePic: canonicalInput.profilePic,
        gender: canonicalInput.gender,
        dob: canonicalInput.dob,
        age: canonicalInput.age,
        countryCode: canonicalInput.countryCode,
        countryName: canonicalInput.countryName,
        role: canonicalInput.role,
        isProfileComplete: canonicalInput.isProfileComplete,
        hostStatus: canonicalInput.hostStatus,
        wallet: canonicalInput.wallet,
        earnings: canonicalInput.earnings,
        hostProfile: canonicalInput.hostProfile,
        settings: canonicalInput.settings,
        vip: canonicalInput.vip,
        profileViewStats: canonicalInput.profileViewStats,
        referralCode: canonicalInput.referralCode,
        referredBy: canonicalInput.referredBy,
        referralStats: canonicalInput.referralStats,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const userRef = doc(db, 'users', uid);
      await setDoc(userRef, newUser, { merge: true });
      return { success: true, user: newUser };
    } catch (error) {
      console.log('FIRESTORE ERROR:', error?.code || 'unknown');
      throw error;
    }
  },
  // New sign-ups race the auth listener's ensureUserProfile. Create the
  // profile, or, if it already exists, add only the sign-up's own fields.
  createOrPatchNewProfile: async (uid, data) => {
    try {
      return await dbService.createUserProfile(uid, data);
    } catch (error) {
      const snapshot = await getDoc(doc(db, 'users', uid));
      if (!snapshot.exists()) throw error;
      const patch = {};
      ['accountId', 'loginEmail', 'email', 'isGuest', 'authProvider', 'accountDetailsAcknowledged'].forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(data, key)) patch[key] = data[key];
      });
      if (data.username && !snapshot.data()?.username) patch.username = data.username;
      patch.updatedAt = serverTimestamp();
      await updateDoc(doc(db, 'users', uid), patch);
      return { success: true };
    }
  },
  ensureUserProfile: async (authUser) => {
    if (!authUser?.uid) throw new Error('No authenticated user found.');
    requireAuthenticatedUser(authUser.uid);
    const userRef = doc(db, 'users', authUser.uid);
    const snapshot = await getDoc(userRef);
    if (!snapshot.exists()) {
      try {
        await dbService.createUserProfile(authUser.uid, {
          username: authUser.displayName || '',
          email: authUser.email || '',
          phone: authUser.phoneNumber || '',
          profilePic: authUser.photoURL || '',
        });
      } catch (createError) {
        // Sign-up writes its own profile at the same moment. If that write won
        // the race, ours lands as a denied update: use the profile it made.
        const retry = await getDoc(userRef);
        if (!retry.exists()) throw createError;
      }
    } else {
      const rawData = snapshot.data();
      const normalized = normalizeUserProfile(authUser.uid, rawData, authUser);
      const migrationPatch = getLegacyMigrationPatch(rawData, normalized);
      // Firebase Auth remains the authority for generated-account passwords.
      if (Object.prototype.hasOwnProperty.call(rawData, 'password')) {
        migrationPatch.password = deleteField();
      }
      if (Object.keys(migrationPatch).length > 0) {
        migrationPatch.updatedAt = serverTimestamp();
        try {
          await updateDoc(userRef, migrationPatch);
        } catch (migrationError) {
          // A legacy ruleset may not yet allow every canonical field. Do not
          // prevent sign-in; surface the normalized profile and retry later.
          console.log('PROFILE MIGRATION ERROR:', migrationError?.code || 'unknown');
        }
      }
    }

    return dbService.getUserProfile(authUser.uid);
  },
  subscribeToUserProfile: (uid, onValue, onError) => {
    if (!uid) return () => {};
    requireAuthenticatedUser(uid);
    return onSnapshot(
      doc(db, 'users', uid),
      (snapshot) => {
        if (auth.currentUser?.uid !== uid) return;
        onValue(snapshot.exists()
          ? normalizeUserProfile(uid, snapshot.data(), auth.currentUser)
          : null);
      },
      (error) => {
        console.log('FIRESTORE ERROR:', error?.code || 'unknown');
        onError?.(error);
      },
    );
  },
  topUpWallet: async (amount) => {
    void amount;
    throw new Error('Credit changes require the trusted server.');
  },
  updateWalletBalance: async (amountDelta) => {
    void amountDelta;
    throw new Error('Credit changes require the trusted server.');
  },
  acknowledgeAccountDetails: async () => {
    const user = requireAuthenticatedUser();
    await setDoc(doc(db, 'users', user.uid), {
      accountDetailsAcknowledged: true,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  },
  claimDailyReward: async () => {
    throw new Error('Credit rewards require the trusted server.');
  },
  grantGoogleBindReward: async (googleUser) => {
    void googleUser;
    return { rewarded: false, deferred: true };
  },
};
