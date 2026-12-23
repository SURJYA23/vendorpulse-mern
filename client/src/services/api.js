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
