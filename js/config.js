// Sakan runtime configuration.
// The anon/publishable key is designed to be public: security comes from the
// database's Row Level Security policies, never from hiding this key.
// NEVER put the service_role / secret key in this file.

const LOCAL = {
  supabaseUrl: 'http://127.0.0.1:54321',
  supabaseKey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH', // default key of `supabase start`
};

// Production Supabase project (see docs/DEPLOYMENT.md). To show the browse-only
// preview instead, put back the placeholder 'https://YOUR-PROJECT-REF.supabase.co'.
const PRODUCTION = {
  supabaseUrl: 'https://oimqcbiuchuajzbmnqga.supabase.co',
  supabaseKey: 'sb_publishable_MIm4-1b5hlFYMSAySn2kww_zA14oBGM',
};

const isLocal = ['localhost', '127.0.0.1', ''].includes(location.hostname);

export const config = {
  ...(isLocal ? LOCAL : PRODUCTION),
  photoBucket: 'listing-photos',
  minPhotos: 3,
  maxPhotos: 12,
  supportEmail: 'housingsakan@gmail.com',
};

export const isConfigured = !config.supabaseUrl.includes('YOUR-PROJECT-REF');
// No database yet: run in browse-only preview mode with demo data (js/services/preview.js).
export const isPreview = !isConfigured;
