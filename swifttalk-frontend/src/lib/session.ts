export function saveSession(account: { token: string; userId: number; username: string }) {
  localStorage.setItem('token', account.token);
  localStorage.setItem('userId', String(account.userId));
  localStorage.setItem('username', account.username);
}

export function logout() {
  for (const key of ['token', 'userId', 'username', 'role']) localStorage.removeItem(key);
  window.location.replace('/login');
}

export function errorMessage(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  if (typeof data === 'string' && data) return data.replace(/^Error: /, '');
  if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
    return data.message || fallback;
  }
  return (error as { response?: unknown } | null)?.response ? fallback : 'Cannot reach the server. Check your connection.';
}
