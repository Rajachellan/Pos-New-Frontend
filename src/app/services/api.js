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

api.interceptors.request.use((config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem("Token") : null;

    if (token) {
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
api.interceptors.response.use(
    (response) => {
        const method = (response.config?.method || '').toLowerCase();
        if (typeof window !== 'undefined' && ['post', 'put', 'patch', 'delete'].includes(method)) {
            const url = response.config?.url || '';
            try {
                // Dynamic import avoided to keep sync; dispatch lightweight invalidation event
                window.dispatchEvent(new CustomEvent('pos_api_mutated', { detail: { url, method } }));
            } catch (e) {}
        }
        return response;
    },
    (error) => Promise.reject(error)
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
