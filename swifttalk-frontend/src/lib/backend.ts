const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname;

export const BACKEND_URL = `http://${host}:8080`;

export const toBackendUrl = (url: string) =>
  url.replace(/^(https?:\/\/[^/]+)?(?=\/attachments\/download\/)/, BACKEND_URL);
