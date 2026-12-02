import { API_URLS } from '../config/api';
import {
  AuthResponse,
  AuthUser,
  Certificate,
  Course,
  CourseModule,
  CourseProgressSummary,
  Enrollment,
  Lesson,
  LessonType,
  Payment,
  Quiz,
  QuizAttemptResult,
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
  const isFormData = init?.body instanceof FormData;
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(extractErrorMessage(text, response.status));
  }

  return response.json() as Promise<T>;
}

export const platformApi = {
  // --- Auth ---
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

  // --- Courses, Modules, Lessons & S3 Videos ---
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
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
  updateCourse(
    courseId: string,
    payload: {
      title?: string;
      description?: string;
      price?: number;
      status?: 'DRAFT' | 'PUBLISHED';
    },
    token?: string,
  ): Promise<Course> {
    return requestJson<Course>(
      `${API_URLS.courses}/courses/${courseId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token,
    );
  },
  deleteCourse(courseId: string, token?: string): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `${API_URLS.courses}/courses/${courseId}`,
      { method: 'DELETE' },
      token,
    );
  },
  addModule(
    courseId: string,
    payload: { title: string; order?: number },
    token?: string,
  ): Promise<CourseModule> {
    return requestJson<CourseModule>(
      `${API_URLS.courses}/courses/${courseId}/modules`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
  deleteModule(moduleId: string, token?: string): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `${API_URLS.courses}/courses/modules/${moduleId}`,
      { method: 'DELETE' },
      token,
    );
  },
  addLesson(
    moduleId: string,
    payload: {
      title: string;
      type?: LessonType;
      content?: string;
      videoUrl?: string;
      order?: number;
    },
    token?: string,
  ): Promise<Lesson> {
    return requestJson<Lesson>(
      `${API_URLS.courses}/courses/modules/${moduleId}/lessons`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
  deleteLesson(lessonId: string, token?: string): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `${API_URLS.courses}/courses/lessons/${lessonId}`,
      { method: 'DELETE' },
      token,
    );
  },
  uploadLessonVideo(lessonId: string, file: File, token?: string): Promise<Lesson> {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<Lesson>(
      `${API_URLS.courses}/courses/lessons/${lessonId}/video`,
      { method: 'POST', body: formData },
      token,
    );
  },
  resolveLessonVideoUrl(lesson: { id: string; videoUrl?: string; videoKey?: string }): string | null {
    if (lesson.videoKey) {
      return `${API_URLS.courses}/courses/lessons/${lesson.id}/video`;
    }
    if (!lesson.videoUrl) return null;
    if (lesson.videoUrl.startsWith('http://') || lesson.videoUrl.startsWith('https://')) {
      return lesson.videoUrl;
    }
    return `${API_URLS.courses}${lesson.videoUrl.startsWith('/') ? '' : '/'}${lesson.videoUrl}`;
  },

  // --- Progress & Enrollments ---
  enrollInCourse(
    payload: { courseId: string; studentId?: string },
    token?: string,
  ): Promise<Enrollment> {
    return requestJson<Enrollment>(
      `${API_URLS.progress}/progress/enrollments`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
  getMyEnrollments(token?: string): Promise<Enrollment[]> {
    return requestJson<Enrollment[]>(
      `${API_URLS.progress}/progress/enrollments/me`,
      undefined,
      token,
    );
  },
  getCourseEnrollments(courseId: string, token?: string): Promise<Enrollment[]> {
    return requestJson<Enrollment[]>(
      `${API_URLS.progress}/progress/enrollments/courses/${courseId}`,
      undefined,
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
    return requestJson<{
      progressPercentage?: number;
      courseCompleted?: boolean;
    }>(
      `${API_URLS.progress}/progress/lessons`,
      {
        method: 'POST',
        body: JSON.stringify({ ...payload, completed: payload.completed ?? true }),
      },
      token,
    );
  },

  // --- Assessments / Quizzes ---
  getCourseQuizzes(courseId: string, token?: string): Promise<Quiz[]> {
    return requestJson<Quiz[]>(
      `${API_URLS.assessments}/assessments/courses/${courseId}/quizzes`,
      undefined,
      token,
    );
  },
  createQuiz(
    payload: {
      courseId: string;
      title: string;
      description?: string;
      passingScore?: number;
      questions?: Array<{
        prompt: string;
        options: Array<{ id: string; text: string }>;
        correctOptionId: string;
        points?: number;
      }>;
    },
    token?: string,
  ): Promise<Quiz> {
    return requestJson<Quiz>(
      `${API_URLS.assessments}/assessments/quizzes`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
  deleteQuiz(quizId: string, token?: string): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `${API_URLS.assessments}/assessments/quizzes/${quizId}`,
      { method: 'DELETE' },
      token,
    );
  },
  submitQuizAttempt(
    quizId: string,
    answers: Array<{ questionId: string; selectedOptionId: string }>,
    token?: string,
  ): Promise<QuizAttemptResult> {
    return requestJson<QuizAttemptResult>(
      `${API_URLS.assessments}/assessments/quizzes/${quizId}/attempts`,
      { method: 'POST', body: JSON.stringify({ answers }) },
      token,
    );
  },
  getMyQuizAttempts(quizId: string, token?: string): Promise<QuizAttemptResult[]> {
    return requestJson<QuizAttemptResult[]>(
      `${API_URLS.assessments}/assessments/quizzes/${quizId}/attempts/me`,
      undefined,
      token,
    );
  },

  // --- Certificates ---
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
  getCertificatePdfUrl(code: string): string {
    return `${API_URLS.certificates}/certificates/${encodeURIComponent(code.trim())}/pdf`;
  },

  // --- Payments ---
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
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
};
