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

// Response Interceptor: Handle 401s and standardize errors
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
      const message = error.response.data?.message || error.message || 'API Request failed';
      const customError = new Error(message);
      customError.status = error.response.status;
      customError.data = error.response.data;
      return Promise.reject(customError);
    }
    return Promise.reject(error);
  }
);

// API Service Methods
export const apiService = {
  // Authentication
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

  // Students
  students: {
    getAll: (params) => apiClient.get('/students', { params }),
    getById: (id) => apiClient.get(`/students/${id}`),
    create: (data) => apiClient.post('/students', data),
    update: (id, data) => apiClient.put(`/students/${id}`, data),
    remove: (id) => apiClient.delete(`/students/${id}`),
  },

  // Faculty
  faculty: {
    getAll: (params) => apiClient.get('/faculty', { params }),
    getById: (id) => apiClient.get(`/faculty/${id}`),
    create: (data) => apiClient.post('/faculty', data),
    update: (id, data) => apiClient.put(`/faculty/${id}`, data),
    remove: (id) => apiClient.delete(`/faculty/${id}`),
  },

  // Courses
  courses: {
    getAll: (params) => apiClient.get('/courses', { params }),
    getById: (id) => apiClient.get(`/courses/${id}`),
    create: (data) => apiClient.post('/courses', data),
    update: (id, data) => apiClient.put(`/courses/${id}`, data),
    remove: (id) => apiClient.delete(`/courses/${id}`),
  },

  // Attendance
  attendance: {
    getAll: (params) => apiClient.get('/attendance', { params }),
    mark: (data) => apiClient.post('/attendance', data),
    update: (id, data) => apiClient.put(`/attendance/${id}`, data),
    remove: (id) => apiClient.delete(`/attendance/${id}`),
  },

  // Announcements
  announcements: {
    getAll: (params) => apiClient.get('/announcements', { params }),
    getById: (id) => apiClient.get(`/announcements/${id}`),
    create: (data) => apiClient.post('/announcements', data),
    update: (id, data) => apiClient.put(`/announcements/${id}`, data),
    remove: (id) => apiClient.delete(`/announcements/${id}`),
  },

  // Dashboard Stats
  dashboard: {
    getStats: () => apiClient.get('/dashboard/stats'),
  },

  // User Accounts & Profile
  users: {
    getAll: () => apiClient.get('/users'),
    create: (data) => apiClient.post('/users', data),
    remove: (id) => apiClient.delete(`/users/${id}`),
    updateProfile: (data) => apiClient.put('/users/profile', data),
  },
};

export default apiClient;
