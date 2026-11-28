import { API_URL, SOCKET_URL } from '../config';
export { API_URL, SOCKET_URL };

export function getAuthToken() {
    try {
        const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
        return localStorage.getItem('token') || user.token || '';
    } catch (e) {
        return localStorage.getItem('token') || '';
    }
}

export function authHeader() {
    const token = getAuthToken();
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

export function authFetch(url, options = {}) {
    const resolvedUrl = url.startsWith('http') ? url : `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
    const headers = {
        ...authHeader(),
        ...(options.headers || {})
    };
    return fetch(resolvedUrl, { ...options, headers });
}
