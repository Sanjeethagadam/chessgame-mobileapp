import { apiRequest } from './apiClient';

function readSession(payload) {
  if (!payload?.token || !payload?.user) {
    throw new Error('The server returned an invalid sign-in response.');
  }

  return { token: payload.token, user: payload.user };
}

export async function login(credentials) {
  return readSession(await apiRequest('/auth/login', {
    method: 'POST',
    body: credentials,
  }));
}

export async function register(details) {
  return readSession(await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: details.name,
      email: details.email,
      password: details.password,
    },
  }));
}

export async function getProfile(token) {
  const response = await apiRequest('/auth/profile', { token });
  if (!response?.user) {
    throw new Error('The server returned an invalid profile response.');
  }
  return response.user;
}

export function logout(token) {
  return apiRequest('/auth/logout', { method: 'POST', token });
}
