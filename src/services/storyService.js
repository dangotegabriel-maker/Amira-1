import { invokeSocial } from './socialBackend';
import { mediaService } from './mediaService';

// Hosts post a photo or video story; it stays live for 24 hours, then the
// server shows it as a Moment on their profile.
export const storyService = Object.freeze({
  mine: () => invokeSocial('getMyStories', {}),
  post: async ({ asset, kind, keepAsMoment = true, isCurrent = () => true }) => {
    const type = kind === 'video' ? 'video' : 'image';
    const media = await mediaService.uploadUserMedia({ asset, category: 'stories', kind: type, isCurrent });
    try {
      return await invokeSocial('postStory', { path: media.path, uri: media.url, type, keepAsMoment: keepAsMoment !== false });
    } catch (error) {
      mediaService.deleteOwnedMedia(media.path).catch(() => {});
      throw error;
    }
  },
  remove: (id) => invokeSocial('deleteStory', { id }),
});

export const timeLeftLabel = (expiresAtMs, nowMs = Date.now()) => {
  const left = Math.max(0, (expiresAtMs || 0) - nowMs);
  if (left <= 0) return 'Ended';
  const hours = Math.floor(left / 3600000);
  if (hours >= 1) return `${hours}h left`;
  return `${Math.max(1, Math.ceil(left / 60000))}m left`;
};
