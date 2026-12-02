export type UserRole = 'ALUMNO' | 'INSTRUCTOR' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export type LessonType = 'VIDEO' | 'TEXT' | 'QUIZ';

export interface Lesson {
  id: string;
  title: string;
  type?: LessonType;
  content?: string;
  videoUrl?: string;
  videoKey?: string;
  order?: number;
}

export interface CourseModule {
  id: string;
  title: string;
  order?: number;
  lessons?: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  description?: string;
  price?: number;
  instructorId?: string;
  status?: 'DRAFT' | 'PUBLISHED';
  modules?: CourseModule[];
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  totalLessons: number;
  progressPercentage: number;
  enrolledAt: string;
  completedAt?: string | null;
}

export interface LessonProgressRecord {
  id: string;
  studentId: string;
  courseId: string;
  lessonId: string;
  completed: boolean;
  completedAt?: string;
}

export interface CourseProgressSummary {
  studentId: string;
  courseId: string;
  enrolled?: boolean;
  enrollmentStatus?: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | null;
  completedLessons: number;
  totalLessons?: number;
  trackedLessons: number;
  progressPercentage?: number;
  completedAt?: string | null;
  lessons?: LessonProgressRecord[];
}

export interface QuizOption {
  id: string;
  text: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: QuizOption[];
  correctOptionId?: string;
  points: number;
  order: number;
}

export interface Quiz {
  id: string;
  courseId: string;
  lessonId?: string;
  title: string;
  description?: string;
  passingScore: number;
  questions: QuizQuestion[];
  createdAt?: string;
}

export interface GradedAnswer {
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
}

export interface QuizAttemptResult {
  id: string;
  quizId?: string;
  courseId?: string;
  studentId: string;
  earnedPoints: number;
  totalPoints: number;
  score: number;
  passingScore?: number;
  passed: boolean;
  submittedAt: string;
  answers: GradedAnswer[];
  quiz?: { id: string; title: string; passingScore: number };
}

export interface Certificate {
  id: string;
  studentId: string;
  courseId: string;
  certificateCode: string;
  recipientName?: string;
  courseTitle?: string;
  pdfKey?: string;
  pdfUrl?: string;
  issuedAt: string;
}

export interface Payment {
  id: string;
  studentId: string;
  courseId: string;
  amount: number | string;
  currency: string;
  status: 'PENDING' | 'COMPLETED' | 'REFUNDED' | 'FAILED';
  paymentMethod?: string;
  createdAt: string;
}
