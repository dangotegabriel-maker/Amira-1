import React, { createContext, useContext } from 'react';
import { CONSUMER, HOST_USER } from './data';
const role = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('role') === 'host' ? 'host' : 'consumer';
const user = role === 'host' ? HOST_USER : CONSUMER;
const session = { isCurrent: () => true, uid: 'me' };
const value = { user, authenticatedSession: session, coins: 120, bootstrapStatus: 'ready', loading: false, isConsumer: role !== 'host', isApprovedHost: role === 'host', retryProfile: () => {}, refreshUser: async () => {}, updateProfile: async () => {}, fetchUserCoins: async () => {}, terminateSession: async () => {}, forceLogout: async () => {} };
const Ctx = createContext(value);
export const UserProvider = ({ children }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useUser = () => useContext(Ctx);
