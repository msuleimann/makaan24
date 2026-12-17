import axios from 'axios';
import Cookies from 'js-cookie';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = Cookies.get('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && Cookies.get('token')) {
      Cookies.remove('token');
      window.location.href = '/auth/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    const token = response.data.token || response.data.access_token;
    if (token) Cookies.set('token', token, { expires: 7, sameSite: 'lax' });
    return response.data;
  },

  register: async (name: string, email: string, password: string) => {
    const response = await api.post('/auth/register', { name, email, password });
    const token = response.data.token || response.data.access_token;
    if (token) Cookies.set('token', token, { expires: 7, sameSite: 'lax' });
    return response.data;
  },

  logout: () => {
    Cookies.remove('token');
    window.location.href = '/';
  },

  getCurrentUser: async () => {
    const response = await api.get('/auth/profile');
    return response.data;
  },
};

// Properties API
export const propertiesAPI = {
  getAll: async (params?: any) => {
    const response = await api.get('/properties', { params });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get(`/properties/${id}`);
    return response.data;
  },

  create: async (propertyData: any) => {
    const response = await api.post('/properties', propertyData);
    return response.data;
  },

  update: async (id: string, propertyData: any) => {
    const response = await api.patch(`/properties/${id}`, propertyData);
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete(`/properties/${id}`);
    return response.data;
  },

  search: async (searchParams: any) => {
    const response = await api.get('/properties', { params: searchParams });
    return response.data;
  },
};

// Export individual functions for backward compatibility
// Pages showing a property collection expect an array, not { data, meta }.
export const fetchProperties = async (params?: any) => {
  const result = await propertiesAPI.getAll(params);
  return Array.isArray(result) ? result : (result?.data || []);
};
export const fetchPropertyById = propertiesAPI.getById;
export const login = authAPI.login;
export const register = authAPI.register;

export default api;

