export const API = "http://127.0.0.1:8000";

const SESSION_KEY = "placement_session";

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// Like fetch, but adds the login token and takes a path like "/students/1"
export function authFetch(path, options = {}) {
  const session = loadSession();
  const headers = { ...(options.headers || {}) };
  if (session) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  return fetch(`${API}${path}`, { ...options, headers }).then((response) => {
    if (response.status === 401) {
      // Token missing or expired: log the person out
      clearSession();
      window.location.reload();
    }
    return response;
  });
}