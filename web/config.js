const DOMAIN = '4stream.duckdns.org';
const onVercel = location.hostname.endsWith('.vercel.app');

export const ORIGIN = onVercel ? `https://${DOMAIN}` : location.origin;
export const MEDIA = onVercel ? '/cdn' : ORIGIN;
export const SERVER_HOURS = 'Monday to Friday, 19:00 to 23:00 (UTC+7)';
