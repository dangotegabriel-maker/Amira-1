// Short text for a daily check-in reward, e.g. "2 Chat Passes + 30s free video".
export const rewardDescription = (reward = {}) => [
  reward.freeMessages > 0 && `${reward.freeMessages} Chat Pass${reward.freeMessages === 1 ? '' : 'es'}`,
  reward.freeVideoSeconds > 0 && `${reward.freeVideoSeconds}s free video`,
  reward.quickMatchCount > 0 && `${reward.quickMatchCount} Quick Match${reward.quickMatchCount === 1 ? '' : 'es'}`,
].filter(Boolean).join(' + ') || 'Check-in only';

// One very short label for a reward tile.
export const rewardShort = (reward = {}) => reward.freeVideoSeconds > 0 ? `${reward.freeVideoSeconds}s video`
  : reward.quickMatchCount > 0 ? `${reward.quickMatchCount} Match` : reward.freeMessages > 0 ? `${reward.freeMessages} Chat` : '—';
