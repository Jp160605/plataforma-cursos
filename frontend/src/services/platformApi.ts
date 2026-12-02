import { API_URLS } from '../config/api';
import {
  AuthResponse,
  AuthUser,
  Certificate,
  Course,
  CourseProgressSummary,
  Payment,
  UserRole,
} from '../types/platform';

function extractErrorMessage(rawText: string, status: number): string {
  if (!rawText) return `Error HTTP ${status}`;
  try {
    const parsed = JSON.parse(rawText) as { message?: string | string[] };
    if (Array.isArray(parsed.message)) return parsed.message.join(' · ');
    if (typeof parsed.message === 'string') return parsed.message;
  } catch {
    // plain text fallback
  }
  return rawText;
}

async function requestJson<T>(
  url: string,
  init?: RequestInit,
  token?: string,
): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(extractErrorMessage(text, response.status));
  }

  return response.json() as Promise<T>;
}

export const platformApi = {
  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>(`${API_URLS.auth}/auth/login`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  register(payload: {
    fullName: string;
    email: string;
    password: string;
    role?: UserRole;
  }): Promise<AuthResponse> {
    return requestJson<AuthResponse>(`${API_URLS.auth}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  refresh(refreshToken: string): Promise<AuthResponse> {
    return requestJson<AuthResponse>(`${API_URLS.auth}/auth/refresh`, {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },
  logout(token: string): Promise<{ loggedOut: boolean }> {
    return requestJson<{ loggedOut: boolean }>(
      `${API_URLS.auth}/auth/logout`,
      { method: 'POST' },
      token,
    );
  },
  me(token: string): Promise<AuthUser> {
    return requestJson<AuthUser>(`${API_URLS.auth}/auth/me`, undefined, token);
  },
  getCourses(): Promise<Course[]> {
    return requestJson<Course[]>(`${API_URLS.courses}/courses`);
  },
  createCourse(
    payload: {
      title: string;
      description?: string;
      price?: number;
      instructorId?: string;
      status?: 'DRAFT' | 'PUBLISHED';
    },
    token?: string,
  ): Promise<Course> {
    return requestJson<Course>(
      `${API_URLS.courses}/courses`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
  getCourseProgress(
    studentId: string,
    courseId: string,
    token?: string,
  ): Promise<CourseProgressSummary> {
    return requestJson<CourseProgressSummary>(
      `${API_URLS.progress}/progress/students/${studentId}/courses/${courseId}`,
      undefined,
      token,
    );
  },
  markLessonCompleted(
    payload: {
      studentId?: string;
      courseId: string;
      lessonId: string;
      completed?: boolean;
    },
    token?: string,
  ) {
    return requestJson(
      `${API_URLS.progress}/progress/lessons`,
      {
        method: 'POST',
        body: JSON.stringify({ ...payload, completed: payload.completed ?? true }),
      },
      token,
    );
  },
  getCertificatesByStudent(studentId: string, token?: string): Promise<Certificate[]> {
    return requestJson<Certificate[]>(
      `${API_URLS.certificates}/certificates/students/${studentId}`,
      undefined,
      token,
    );
  },
  verifyCertificateByCode(code: string): Promise<Certificate> {
    return requestJson<Certificate>(
      `${API_URLS.certificates}/certificates/verify/${encodeURIComponent(code.trim())}`,
    );
  },
  getAllPayments(token?: string): Promise<Payment[]> {
    return requestJson<Payment[]>(`${API_URLS.payments}/payments`, undefined, token);
  },
  getPaymentsByStudent(studentId: string, token?: string): Promise<Payment[]> {
    return requestJson<Payment[]>(
      `${API_URLS.payments}/payments/students/${studentId}`,
      undefined,
      token,
    );
  },
  createPayment(
    payload: {
      studentId?: string;
      courseId: string;
      amount: number;
      currency: string;
      paymentMethod?: string;
    },
    token?: string,
  ): Promise<Payment> {
    return requestJson<Payment>(
      `${API_URLS.payments}/payments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};
