const GATEWAY_URL = import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost/api';

export const API_URLS = {
  gateway: GATEWAY_URL,
  auth: import.meta.env.VITE_AUTH_URL || GATEWAY_URL,
  courses: import.meta.env.VITE_COURSES_URL || GATEWAY_URL,
  progress: import.meta.env.VITE_PROGRESS_URL || GATEWAY_URL,
  certificates: import.meta.env.VITE_CERTIFICATES_URL || GATEWAY_URL,
  payments: import.meta.env.VITE_PAYMENTS_URL || GATEWAY_URL,
  assessments: import.meta.env.VITE_ASSESSMENTS_URL || GATEWAY_URL,
} as const;
