import { default as axios } from 'axios';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
const client = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json' },
});

let unauthorizedHandler = null;

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const token = error.config?.sessionToken;
    const code = error.response?.data?.code;
    if (status === 401 && token) {
      unauthorizedHandler?.(token);
    }

    const message = error.response?.data?.message
      || (error.request
        ? 'Could not reach the backend. Check the API address, network, and server.'
        : error.message)
      || 'The API request failed.';
    return Promise.reject(Object.assign(new Error(message), {
      status,
      code,
      details: error.response?.data?.details,
    }));
  },
);

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export async function apiRequest(path, { method = 'GET', body, token, params } = {}) {
  if (!API_BASE_URL) {
    throw new Error('Backend is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.');
  }

  const response = await client.request({
    url: path,
    method,
    data: body,
    params,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    sessionToken: token,
  });
  return response.data;
}
