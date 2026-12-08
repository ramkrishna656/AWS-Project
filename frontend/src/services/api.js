import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request Interceptor: Attach JWT Token from localStorage
apiClient.interceptors.request.use(
  (config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle 401s, gateway/service unavailability, and standardize errors
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response) {
      if (error.response.status === 401) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        }
      }
      const message =
        error.response.data?.message ||
        (error.response.status === 502 || error.response.status === 503
          ? 'Requested microservice is temporarily unavailable.'
          : error.response.status === 504
            ? 'Microservice request timed out. Please try again.'
            : error.message) ||
        'API Request failed';
      const customError = new Error(message);
      customError.status = error.response.status;
      customError.data = error.response.data;
      return Promise.reject(customError);
    }
    const netError = new Error('Unable to reach the API Gateway. Please check your connection.');
    netError.status = 503;
    return Promise.reject(netError);
  }
);

const accountsApi = {
  getAll: () => apiClient.get('/accounts'),
  create: (data) => apiClient.post('/accounts', data),
  remove: (id) => apiClient.delete(`/accounts/${id}`),
  getProfile: () => apiClient.get('/accounts/profile'),
  updateProfile: (data) => apiClient.put('/accounts/profile', data),
};

// API Service Methods (Routed through API Gateway)
export const apiService = {
  // Authentication Service (/api/auth/*)
  auth: {
    async login(email, password) {
      const res = await apiClient.post('/auth/login', { email, password });
      if (res.data?.token) {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      }
      return res.data;
    },
    async logout() {
      try {
        await apiClient.post('/auth/logout');
      } catch {
        // ignore network error on logout
      } finally {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    },
    async getMe() {
      const res = await apiClient.get('/auth/me');
      return res.data;
    },
    async getSetupStatus() {
      const res = await apiClient.get('/auth/setup-status');
      return res.data;
    },
    async setupAdmin(data) {
      const res = await apiClient.post('/auth/setup', data);
      if (res.data?.token) {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      }
      return res.data;
    },
  },

  // Student Service (/api/students/*)
  students: {
    getAll: (params) => apiClient.get('/students', { params }),
    getById: (id) => apiClient.get(`/students/${id}`),
    create: (data) => apiClient.post('/students', data),
    update: (id, data) => apiClient.put(`/students/${id}`, data),
    remove: (id) => apiClient.delete(`/students/${id}`),
  },

  // Faculty Service (/api/faculty/*)
  faculty: {
    getAll: (params) => apiClient.get('/faculty', { params }),
    getById: (id) => apiClient.get(`/faculty/${id}`),
    getAssignments: (id) => apiClient.get(`/faculty/${id}/assignments`),
    create: (data) => apiClient.post('/faculty', data),
    update: (id, data) => apiClient.put(`/faculty/${id}`, data),
    remove: (id) => apiClient.delete(`/faculty/${id}`),
  },

  // Course Service (/api/courses/*)
  courses: {
    getAll: (params) => apiClient.get('/courses', { params }),
    getById: (id) => apiClient.get(`/courses/${id}`),
    create: (data) => apiClient.post('/courses', data),
    update: (id, data) => apiClient.put(`/courses/${id}`, data),
    assignFaculty: (id, facultyId) => apiClient.put(`/courses/${id}/assign-faculty`, { facultyId }),
    enrollStudent: (id, studentId) => apiClient.post(`/courses/${id}/enroll`, { studentId }),
    remove: (id) => apiClient.delete(`/courses/${id}`),
  },

  // Attendance Service (/api/attendance/*)
  attendance: {
    getAll: (params) => apiClient.get('/attendance', { params }),
    getPercentage: (params) => apiClient.get('/attendance/percentage', { params }),
    getReports: (params) => apiClient.get('/attendance/reports', { params }),
    mark: (data) => apiClient.post('/attendance', data),
    update: (id, data) => apiClient.put(`/attendance/${id}`, data),
    remove: (id) => apiClient.delete(`/attendance/${id}`),
  },

  // Announcement Service (/api/announcements/*)
  announcements: {
    getAll: (params) => apiClient.get('/announcements', { params }),
    getById: (id) => apiClient.get(`/announcements/${id}`),
    create: (data) => apiClient.post('/announcements', data),
    update: (id, data) => apiClient.put(`/announcements/${id}`, data),
    updateVisibility: (id, data) => apiClient.patch(`/announcements/${id}/visibility`, data),
    remove: (id) => apiClient.delete(`/announcements/${id}`),
  },

  // Dashboard Service (/api/dashboard/*)
  dashboard: {
    getStats: (params) => apiClient.get('/dashboard/stats', { params }),
  },

  // Accounts & Profile (/api/accounts/*; users alias preserved for compatibility)
  accounts: accountsApi,
  users: accountsApi,

  // Gateway Health
  gateway: {
    getHealth: () => apiClient.get('/health'),
    getServicesHealth: () => apiClient.get('/health/services'),
  },
};

export default apiClient;
