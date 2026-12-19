// Photo and video uploads use Firebase Storage, which the Blaze plan covers.
// They are on unless a build explicitly sets EXPO_PUBLIC_ENABLE_MEDIA_UPLOADS=false.
export const mediaUploadsEnabled = () => process.env.EXPO_PUBLIC_ENABLE_MEDIA_UPLOADS !== 'false';
