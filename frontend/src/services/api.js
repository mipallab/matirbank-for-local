const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// In-memory access token storage
let accessToken = localStorage.getItem('accessToken') || null;

export const setTokens = (access, refresh) => {
  accessToken = access;
  if (access) localStorage.setItem('accessToken', access);
  else localStorage.removeItem('accessToken');

  if (refresh) localStorage.setItem('refreshToken', refresh);
  else localStorage.removeItem('refreshToken');
};

export const getAccessToken = () => accessToken;
export const getRefreshToken = () => localStorage.getItem('refreshToken');

// General request wrapper with auto-retry on expired token
const request = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const token = getAccessToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions = {
    ...options,
    headers,
  };

  // Handle multipart/form-data upload headers (let browser set boundary)
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${url}`, fetchOptions);
  } catch (error) {
    console.error('Fetch network error:', error);
    throw new Error('Unable to connect to backend server. Please make sure the server is running on port 5000.');
  }

  if (response.status === 401) {
    const data = await response.clone().json().catch(() => ({}));
    
    // If token expired, try to refresh
    if (data.code === 'TOKEN_EXPIRED') {
      console.log('Access token expired, attempting silent refresh...');
      const success = await refreshTokens();
      if (success) {
        // Retry original request with new access token
        headers['Authorization'] = `Bearer ${getAccessToken()}`;
        try {
          response = await fetch(`${API_BASE}${url}`, fetchOptions);
        } catch (error) {
          throw new Error('Unable to connect to backend server. Please make sure the server is running on port 5000.');
        }
      } else {
        // Refresh failed, logout
        logoutUser();
        throw new Error('Session expired. Please log in again.');
      }
    }
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'API request failed');
  }

  return response.json();
};

const refreshTokens = async () => {
  const rToken = getRefreshToken();
  if (!rToken) return false;

  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rToken }),
    });

    if (!response.ok) return false;

    const data = await response.json();
    setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch (error) {
    console.error('Refresh token error:', error);
    return false;
  }
};

const logoutUser = () => {
  setTokens(null, null);
  localStorage.removeItem('user');
  window.dispatchEvent(new Event('auth-logout'));
};

// API Endpoints
export const authAPI = {
  login: async (identifier, password, fcmToken) => {
    const data = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, fcmToken }),
    });
    setTokens(data.accessToken, data.refreshToken);
    localStorage.setItem('user', JSON.stringify(data.user));
    return data.user;
  },
  register: async (name, email, phone, password, role, teamLeaderId) => {
    const data = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, phone, password, role, teamLeaderId }),
    });
    setTokens(data.accessToken, data.refreshToken);
    localStorage.setItem('user', JSON.stringify(data.user));
    return data.user;
  },
  logout: () => {
    logoutUser();
  },
  getProfile: () => request('/auth/me'),
};

export const bankAPI = {
  list: () => request('/banks'),
  get: (id) => request(`/banks/${id}`),
  create: (bankData) => request('/banks', {
    method: 'POST',
    body: JSON.stringify(bankData),
  }),
  update: (id, bankData) => request(`/banks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(bankData),
  }),
  searchDonor: (q) => request(`/banks/search-donor?q=${encodeURIComponent(q)}`),
  getCollections: (id) => request(`/banks/${id}/collections`),
};

export const collectionAPI = {
  submitRequest: (collectionData) => request('/collections/request', {
    method: 'POST',
    body: JSON.stringify(collectionData),
  }),
  startEdit: (id) => request(`/collections/${id}/start-edit`, {
    method: 'PATCH',
  }),
  update: (id, collectionData) => request(`/collections/${id}/update`, {
    method: 'PATCH',
    body: JSON.stringify(collectionData),
  }),
  getPending: () => request('/collections/pending'),
  approve: (id, correctedData = {}) => request(`/collections/${id}/approve`, {
    method: 'PATCH',
    body: JSON.stringify(correctedData),
  }),
  reject: (id, tlRejectionReason) => request(`/collections/${id}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ tlRejectionReason }),
  }),
};

export const handoverAPI = {
  getTLLedger: () => request('/team-leader/ledger'),
  submitHandover: (collectionIds) => request('/team-leader/handover-request', {
    method: 'POST',
    body: JSON.stringify({ collectionIds }),
  }),
  getAdminRequests: () => request('/admin/handover-requests'),
  acceptBatch: (teamLeaderId, collectionIds) => request(`/admin/handover-requests/${teamLeaderId}/accept`, {
    method: 'PATCH',
    body: JSON.stringify({ collectionIds }),
  }),
};

export const settlementAPI = {
  getAdminView: () => request('/settlement/admin'),
  getTeamLeaderView: () => request('/settlement/team-leader'),
  settleOne: (collectionId, mrNumber) => request(`/settlement/${collectionId}/single`, {
    method: 'PATCH',
    body: JSON.stringify({ mrNumber }),
  }),
  bulkSettle: (settlements) => request('/settlement/bulk', {
    method: 'POST',
    body: JSON.stringify({ settlements }),
  }),
};

export const aiAPI = {
  extractDonorDoc: (fileOrFormData) => {
    let body = fileOrFormData;
    if (fileOrFormData instanceof File || fileOrFormData instanceof Blob) {
      body = new FormData();
      body.append('document', fileOrFormData);
    }
    return request('/ai/extract-donor-doc', {
      method: 'POST',
      body,
    });
  },
  extractReceipt: (fileOrFormData) => {
    let body = fileOrFormData;
    if (fileOrFormData instanceof File || fileOrFormData instanceof Blob) {
      body = new FormData();
      body.append('receipt', fileOrFormData);
    }
    return request('/ai/extract-receipt', {
      method: 'POST',
      body,
    });
  },
  chat: (message, conversationHistory, lang = 'bn') => request('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message, conversationHistory, lang }),
  }),
};

export const dashboardAPI = {
  getDonor: () => request('/dashboard/donor'),
  getTeamLeader: () => request('/dashboard/team-leader'),
  getHead: () => request('/dashboard/head'),
};

export const userAPI = {
  list: (role) => request(`/users${role ? `?role=${role}` : ''}`),
  updateRole: (id, updateData) => request(`/users/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify(updateData),
  }),
};
