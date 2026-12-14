const DOMAIN = '4stream.duckdns.org';
const CDN_DOMAIN = '4stream-nt536.vercel.app';
const onVercel = location.hostname.endsWith('.vercel.app');

export const ORIGIN = onVercel ? `https://${DOMAIN}` : location.origin;
export const MEDIA = onVercel ? '/cdn' : ORIGIN;
export const VOD_MEDIA = location.hostname === DOMAIN ? `https://${CDN_DOMAIN}/cdn` : MEDIA;
export const SERVER_HOURS = 'Monday to Friday, 19:00 to 23:00 (UTC+7)';
