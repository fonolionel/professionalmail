const configuredApiBaseUrl = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
const developmentHost = window.location.hostname;
const shouldUseDevelopmentProxy = process.env.NODE_ENV === 'development'
  && (
    developmentHost === 'localhost'
    || developmentHost === '127.0.0.1'
    || developmentHost.endsWith('.trycloudflare.com')
  );
const API_BASE_URL = shouldUseDevelopmentProxy ? '' : configuredApiBaseUrl;
const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID || '';

export { API_BASE_URL, GOOGLE_CLIENT_ID };
