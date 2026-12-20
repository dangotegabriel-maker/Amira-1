// Sample data for the design preview only. Never bundled in the real app.
const IMAGES = {}; let next = 0;
const photo = (id) => { if (!IMAGES[id]) IMAGES[id] = `https://preview.amira.local/img/p${(next++ % 12) + 1}.png`; return IMAGES[id]; };
const now = Date.now();
export const HOSTS = [
  ['h1', 'Esi', 'GH', 'online', 'photo-1494790108377-be9c29b29330', true],
  ['h2', 'Abena', 'GH', 'online', 'photo-1534528741775-53994a69daeb', true],
  ['h3', 'Akosua', 'GH', 'offline', 'photo-1517841905240-472988babdf9', false],
  ['h4', 'Adwoa', 'NG', 'online', 'photo-1531123897727-8f129e1688ce', true],
  ['h5', 'Efua', 'KE', 'busy', 'photo-1524504388940-b1c1722653e1', false],
  ['h6', 'Yaa', 'GH', 'offline', 'photo-1544005313-94ddf0286df2', false],
  ['h7', 'Nana', 'GH', 'online', 'photo-1529626455594-4ff0802cfb7e', false],
  ['h8', 'Ama', 'CI', 'online', 'photo-1488426862026-3ee34a7d66df', false],
].map(([uid, username, countryCode, availability, image, story], index) => ({
  uid, username, countryCode, role: 'host', age: 22 + index,
  profilePic: photo(image),
  hostStatus: { isApproved: true, availability },
  hostProfile: { bio: 'Love good music and long talks. Ask me about Accra food spots.', interests: ['Music', 'Food', 'Travel', 'Movies'], videoRateCredits: 2500 + index * 500, gallery: [photo(image), photo('photo-1512316609839-ce289d3eba0a'), photo('photo-1529139574466-a303027c1d8b'), photo('photo-1508214751196-bcfd4ca60f91')], introVideoUrl: '', languages: ['English', 'Twi'] },
  hasActiveStory: story, stories: story ? [{ id: `${uid}-s`, type: 'image', uri: photo(image), visibility: 'public', expiresAtMs: now + 3600000 }] : [], storyThumbnail: story ? photo(image) : '',
  moments: [{ id: `${uid}-m1`, type: 'image', uri: photo('photo-1534751516642-a1af1ef26a56'), visibility: 'public' }, { id: `${uid}-m2`, type: 'image', uri: photo('photo-1508214751196-bcfd4ca60f91'), visibility: 'public' }, { id: `${uid}-m3`, type: 'image', uri: photo('photo-1512316609839-ce289d3eba0a'), visibility: 'public' }],
  amiraId: `AMR-10${index}482`,
}));

export const CONSUMER = {
  uid: 'me', username: 'Kofi', countryCode: 'GH', countryName: 'Ghana', role: 'consumer', dob: '1996-04-02', gender: 'male',
  isProfileComplete: true, hostStatus: { isApproved: false, availability: 'offline' }, wallet: { creditBalance: 120 },
  vip: { status: 'inactive', tier: 'FREE' }, amiraId: 'AMR-204816', profilePic: '',
};
export const HOST_USER = { ...HOSTS[0], uid: 'me', isProfileComplete: true, wallet: { creditBalance: 0 }, earnings: { pending: 340, available: 1200 } };

const ts = (minutesAgo) => ({ toMillis: () => now - minutesAgo * 60000, toDate: () => new Date(now - minutesAgo * 60000), seconds: Math.floor((now - minutesAgo * 60000) / 1000), nanoseconds: 0 });
export const CONVERSATIONS = HOSTS.slice(0, 7).map((host, index) => ({
  id: `h${index + 1}__me`, participantIds: ['me', host.uid],
  participants: { [host.uid]: { username: host.username, profilePic: host.profilePic }, me: { username: 'Kofi' } },
  lastMessage: { text: ['See you at 8?', 'Thanks for the rose!', 'haha true', 'Good morning', 'Call me later 😊', 'Are you free tonight?', 'Hi'][index], senderId: index % 2 ? host.uid : 'me' },
  lastMessageAt: ts([3, 20, 95, 300, 1500, 2900, 5000][index]), unreadCounts: { me: [2, 1, 0, 0, 0, 3, 0][index] },
}));
export const MESSAGES = [
  { id: 'm1', senderId: 'h1', text: 'Hi! How was your day?', createdAt: ts(30), type: 'text' },
  { id: 'm2', senderId: 'me', text: 'Busy but good. Sent you a rose 🌹', createdAt: ts(28), type: 'text' },
  { id: 'm3', senderId: 'h1', text: 'Merci beaucoup ! Tu es adorable', translation: { lang: 'en', from: 'fr', text: 'Thank you so much! You are adorable' }, createdAt: ts(25), type: 'text' },
  { id: 'f1', type: 'friendship_created', senderId: null, text: 'You have become friends', createdAt: ts(20) },
  { id: 'm4', senderId: 'me', text: 'Video call later?', createdAt: ts(10), type: 'text', replyTo: { id: 'm3', senderId: 'h1', type: 'text', text: 'Merci beaucoup ! Tu es adorable' } },
  { id: 'm5', senderId: 'h1', text: 'Oui ! Je suis en ligne à 20h', translation: { lang: 'en', from: 'fr', text: 'Yes! I am online at 8pm' }, createdAt: ts(3), type: 'text' },
];
export const NOTICES = [
  { id: 'n1', title: 'New fan', body: 'Abena followed you.', isRead: false, actorUid: 'h2' },
  { id: 'n2', title: 'New friend', body: 'You and Esi follow each other. Chat is free between friends.', isRead: true, actorUid: 'h1' },
];
export const STORIES_PREVIEW = HOSTS[0].stories;
