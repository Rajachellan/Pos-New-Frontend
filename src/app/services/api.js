import axios from 'axios'

const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8002/api").trim().replace(/\/+$/, "");
const resolvedBaseUrl = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

const api = axios.create({
    baseURL: resolvedBaseUrl,
    timeout: 15000,
    headers: {
        "Content-Type": "application/json"
    }
});

// Concurrent identical GET request deduplication map
const inflightGetMap = new Map();

// Guard so multiple concurrent 401 responses only trigger one session-expired logout
let lastSessionExpiredBroadcastAt = 0;

/**
 * Decode JWT payload safely in browser without external dependencies.
 * Returns expiration timestamp in milliseconds, or null if not a JWT / no exp.
 */
export function getJwtExpirationMs(token) {
    if (!token || typeof token !== 'string') return null;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
        const json = atob(padded);
        const payload = JSON.parse(json);
        if (typeof payload.exp === 'number') {
            return payload.exp * 1000;
        }
    } catch (e) {}
    return null;
}

export function isJwtExpired(token, bufferMs = 5000) {
    if (!token || typeof token !== 'string') return true;
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const expMs = getJwtExpirationMs(token);
    if (expMs === null) return false;
    return Date.now() >= expMs - bufferMs;
}

function isPublicAuthUrl(url) {
    const u = String(url || '').toLowerCase();
    return u.includes('/user/login') || u.includes('/user/register') || u.includes('/organizations/register');
}

function broadcastSessionExpired(reason) {
    if (typeof window === 'undefined') return;
    const now = Date.now();
    if (now - lastSessionExpiredBroadcastAt < 2000) return;
    lastSessionExpiredBroadcastAt = now;

    // Clear in-flight deduplication map immediately
    inflightGetMap.clear();

    try {
        window.dispatchEvent(
            new CustomEvent('pos_session_expired', {
                detail: { reason: reason || 'Your session has expired. Please sign in again.' },
            })
        );
    } catch (e) {}
}

api.interceptors.request.use((config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem("Token") : null;

    if (token) {
        // Proactive client-side check: if JWT is already expired, auto-logout immediately
        if (!isPublicAuthUrl(config.url) && isJwtExpired(token)) {
            broadcastSessionExpired('Your session has expired. Please sign in again.');
            const err = new axios.Cancel('Session expired');
            return Promise.reject(err);
        }
        config.headers.Authorization = `Bearer ${token}`;
    }

    if (typeof window !== 'undefined') {
        const userDataStr = localStorage.getItem("UserData");
        if (userDataStr) {
            try {
                const userData = JSON.parse(userDataStr);
                if (userData.organizationId && !config.headers['x-organization-id']) {
                    config.headers['x-organization-id'] = userData.organizationId;
                }
            } catch (e) {}
        }

        const selectedBranch = localStorage.getItem("pos_selected_branch");
        if (selectedBranch === 'b1') {
            localStorage.removeItem("pos_selected_branch");
        } else if (selectedBranch && selectedBranch !== 'ALL' && !config.headers['x-branch-id']) {
            config.headers['x-branch-id'] = selectedBranch;
        }
    }

    return config;
});

// Automatically invalidate relevant frontend cache entries after mutations
// AND trigger automatic logout on 401 (expired/invalid session)
api.interceptors.response.use(
    (response) => {
        const method = (response.config?.method || '').toLowerCase();
        if (typeof window !== 'undefined' && ['post', 'put', 'patch', 'delete'].includes(method)) {
            const url = response.config?.url || '';
            try {
                window.dispatchEvent(new CustomEvent('pos_api_mutated', { detail: { url, method } }));
            } catch (e) {}
        }
        return response;
    },
    (error) => {
        if (typeof window !== 'undefined' && error?.response) {
            const status = error.response.status;
            const code = error.response.data?.code;
            const message = error.response.data?.message;
            const reqUrl = error.config?.url || '';
            const hasToken = Boolean(localStorage.getItem("Token"));
            const currentPath = window.location.pathname || '';
            const isOnPublicPage = currentPath === '/' || currentPath.startsWith('/user/login');
            const lowerMsg = String(message || '').toLowerCase();

            // Trigger auto-logout on any 401 for an authenticated session or protected route
            if (status === 401 && !isPublicAuthUrl(reqUrl) && (hasToken || !isOnPublicPage)) {
                broadcastSessionExpired(
                    code === 'TOKEN_EXPIRED'
                        ? 'Your session has expired. Please sign in again.'
                        : message || 'Your session is no longer valid. Please sign in again.'
                );
            } else if (
                status === 403 &&
                hasToken &&
                (
                    code === 'ACCOUNT_SUSPENDED' ||
                    code === 'ORGANIZATION_SUSPENDED' ||
                    lowerMsg.includes('account is not active') ||
                    lowerMsg.includes('organization is inactive') ||
                    lowerMsg.includes('suspended')
                )
            ) {
                broadcastSessionExpired(message || 'Your account or organization is inactive.');
            }
        }
        return Promise.reject(error);
    }
);

// Deduplicate simultaneous identical GET requests across components (e.g. Navbar + Page mounting together)
const originalGet = api.get.bind(api);
api.get = function deduplicatedGet(url, config) {
    // Skip deduplication if caller explicitly opted out or passed custom signal/params
    if (config?.skipDedup || config?.signal) {
        return originalGet(url, config);
    }

    const branchHeader = typeof window !== 'undefined' ? localStorage.getItem("pos_selected_branch") || "" : "";
    const paramsKey = config?.params ? JSON.stringify(config.params) : "";
    const dedupKey = `${url}|${paramsKey}|${branchHeader}`;

    if (inflightGetMap.has(dedupKey)) {
        return inflightGetMap.get(dedupKey);
    }

    const promise = originalGet(url, config).finally(() => {
        inflightGetMap.delete(dedupKey);
    });

    inflightGetMap.set(dedupKey, promise);
    return promise;
};

export default api
