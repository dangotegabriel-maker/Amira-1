import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

const mockUpdate = jest.fn(async () => ({})), mockUpload = jest.fn(), mockDelete = jest.fn(async () => undefined);
let mockUser;
jest.mock('lucide-react-native', () => new Proxy({}, { get: (_t, key) => key === '__esModule' ? false : () => null }));
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({ user: mockUser, refreshUser: jest.fn(async () => undefined) }) }));
jest.mock('../../../hooks/useSessionGuard', () => ({ useSessionGuard: () => () => true }));
jest.mock('../../../services/firebaseService', () => ({ dbService: { updateUserProfile: (...a) => mockUpdate(...a) } }));
jest.mock('../../../services/mediaService', () => ({ mediaService: { uploadUserMedia: (...a) => mockUpload(...a), deleteOwnedMedia: (...a) => mockDelete(...a) } }));
jest.mock('expo-image-picker', () => ({ requestMediaLibraryPermissionsAsync: async () => ({ granted: true }), launchImageLibraryAsync: async () => ({ canceled: false, assets: [{ uri: 'file:///p.jpg' }] }), MediaTypeOptions: { Images: 'Images' } }));
const { default: ManageGallery, normalizeGallery, moveItem } = require('../ManageGalleryScreen');

const host = (gallery) => ({ uid: 'h', role: 'creator', hostStatus: { isApproved: true }, hostProfile: { gallery } });
beforeEach(() => { jest.clearAllMocks(); jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });
afterEach(() => jest.restoreAllMocks());

test('normalizes old URL entries and moves photos', () => {
  expect(normalizeGallery(['https://a', { url: 'https://b', path: 'users/h/gallery/b.jpg' }, 'not-a-url'])).toEqual([
    { url: 'https://a', visibility: 'public' }, { url: 'https://b', path: 'users/h/gallery/b.jpg', visibility: 'public' }]);
  expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
});

test('a verified Host adds, reorders and removes photos', async () => {
  mockUser = host(['https://a', 'https://b']);
  mockUpload.mockResolvedValue({ url: 'https://c', path: 'users/h/gallery/c.jpg' });
  const screen = render(<ManageGallery />);
  await act(async () => fireEvent.press(screen.getByText('Add a photo')));
  expect(mockUpload).toHaveBeenCalledWith(expect.objectContaining({ category: 'gallery', kind: 'image' }));
  expect(mockUpdate).toHaveBeenLastCalledWith('h', expect.objectContaining({ hostProfile: { gallery: [
    { url: 'https://a', visibility: 'public' }, { url: 'https://b', visibility: 'public' }, { url: 'https://c', path: 'users/h/gallery/c.jpg', visibility: 'public' }] } }));
  await act(async () => fireEvent.press(screen.getByLabelText('Move photo 3 earlier')));
  expect(mockUpdate.mock.calls.at(-1)[1].hostProfile.gallery.map((g) => g.url)).toEqual(['https://a', 'https://c', 'https://b']);
  fireEvent.press(screen.getByLabelText('Remove photo 2'));
  await act(async () => Alert.alert.mock.calls.at(-1)[2].find((a) => a.text === 'Remove').onPress());
  expect(mockUpdate.mock.calls.at(-1)[1].hostProfile.gallery.map((g) => g.url)).toEqual(['https://a', 'https://b']);
  expect(mockDelete).toHaveBeenCalledWith('users/h/gallery/c.jpg');
});

test('members cannot manage a gallery', () => {
  mockUser = { uid: 'm', role: 'consumer', hostStatus: { isApproved: false } };
  const screen = render(<ManageGallery />);
  expect(screen.getByText(/verified Host/)).toBeTruthy();
  expect(screen.queryByText('Add a photo')).toBeNull();
});
