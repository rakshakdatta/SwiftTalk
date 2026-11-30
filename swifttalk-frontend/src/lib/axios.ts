import axios from 'axios';
import { BACKEND_URL } from './backend';
import { logout } from './session';

const api = axios.create({
  baseURL: BACKEND_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && !config.url?.startsWith('/auth/')) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  const status = error?.response?.status;
  const url: string = error?.config?.url ?? '';
  if ((status === 401 || status === 403) && !url.startsWith('/auth/')) {
    logout();
  }
  return Promise.reject(error);
});

export default api;
