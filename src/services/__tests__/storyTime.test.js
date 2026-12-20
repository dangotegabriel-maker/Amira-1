jest.mock('../socialBackend', () => ({ invokeSocial: jest.fn() }));
jest.mock('../mediaService', () => ({ mediaService: { uploadUserMedia: jest.fn(), deleteOwnedMedia: jest.fn(async () => {}) } }));
import { storyService, timeLeftLabel } from '../storyService';
import { invokeSocial } from '../socialBackend';
import { mediaService } from '../mediaService';
test('time left reads in hours, then minutes, then ended', () => {
  const now = 1000000;
  expect(timeLeftLabel(now + 5 * 3600000 + 10, now)).toBe('5h left');
  expect(timeLeftLabel(now + 30 * 60000, now)).toBe('30m left');
  expect(timeLeftLabel(now + 1000, now)).toBe('1m left');
  expect(timeLeftLabel(now - 1, now)).toBe('Ended');
});
test('a failed post removes the uploaded file', async () => {
  mediaService.uploadUserMedia.mockResolvedValue({ path: 'users/h/stories/a.jpg', url: 'https://x' });
  invokeSocial.mockRejectedValue(new Error('nope'));
  await expect(storyService.post({ asset: { uri: 'file:///a.jpg' }, kind: 'image' })).rejects.toThrow('nope');
  expect(invokeSocial).toHaveBeenCalledWith('postStory', { path: 'users/h/stories/a.jpg', uri: 'https://x', type: 'image', keepAsMoment: true });
  expect(mediaService.deleteOwnedMedia).toHaveBeenCalledWith('users/h/stories/a.jpg');
});
