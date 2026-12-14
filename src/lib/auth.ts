export const TOKEN_KEY = 'eke-ops-access-token-v1'
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

export type Account = { id: string; email: string; display_name: string }
export type LoginResult = { access_token: string; token_type: string; user: Account }

export class AuthError extends Error {
  constructor(public status: number) { super(`Authentication request failed: ${status}`) }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, options)
  if (!response.ok) throw new AuthError(response.status)
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function register(email: string, password: string, displayName: string): Promise<Account> {
  return request('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, display_name: displayName }) })
}

export function signIn(email: string, password: string): Promise<LoginResult> {
  return request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
}

export function currentAccount(token: string): Promise<Account> {
  return request('/auth/me', { headers: { Authorization: `Bearer ${token}` } })
}

export function signOut(token: string): Promise<void> {
  return request('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
}

export function requestPasswordReset(email: string): Promise<void> {
  return request('/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) })
}

export function resetPassword(token: string, password: string): Promise<void> {
  return request('/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) })
}
