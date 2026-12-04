// Pure helpers for per-user pin / mute / clear-history preferences.
export const DEFAULT_PREFS = Object.freeze({ pinned: false, muted: false, clearedAtMs: 0 });

export const normalizePrefs = (value) => ({
  pinned: value?.pinned === true,
  muted: value?.muted === true,
  clearedAtMs: Number.isSafeInteger(value?.clearedAtMs) && value.clearedAtMs > 0 ? value.clearedAtMs : 0,
});

export const messageTimeMs = (value) => {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
};

// Messages still pending a server timestamp are always visible.
export const visibleAfterClear = (messages, prefs) => {
  const cutoff = normalizePrefs(prefs).clearedAtMs;
  if (!cutoff) return messages;
  return messages.filter((message) => !message?.createdAt || messageTimeMs(message.createdAt) > cutoff);
};

export const sortInbox = (conversations, prefsById = {}) => [...conversations].sort((a, b) =>
  Number(normalizePrefs(prefsById[b.id]).pinned) - Number(normalizePrefs(prefsById[a.id]).pinned)
  || messageTimeMs(b.lastMessageAt) - messageTimeMs(a.lastMessageAt));

