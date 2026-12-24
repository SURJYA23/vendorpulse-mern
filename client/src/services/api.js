import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'vp_token';
export const USER_STORAGE_KEY = 'vp_user';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach the stored JWT automatically to every outgoing API request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Clear expired/invalid auth on 401 from protected endpoints and redirect to /login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Extracts a readable message from Axios/backend error responses.
 */
export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (err?.response?.data?.message) {
    return err.response.data.message;
  }
  if (err?.code === 'ERR_NETWORK') {
    return 'Unable to reach the server. Please make sure the backend is running.';
  }
  return err?.message || fallback;
};

export default api;
