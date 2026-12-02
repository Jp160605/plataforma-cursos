import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { platformApi } from '../services/platformApi';
import {
  Certificate,
  Course,
  CourseProgressSummary,
  Enrollment,
  Payment,
  UserRole,
} from '../types/platform';

const DEFAULT_STUDENT_ID = '2b1499bd-affe-42a6-a9c7-a955af65ee84';
const DEFAULT_COURSE_ID = '1e8160ee-7b91-4c58-97d6-c58ef095ec44';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface PlatformContextValue {
  studentId: string;
  setStudentId: (id: string) => void;
  courseId: string;
  setCourseId: (id: string) => void;
  token: string;
  setToken: (token: string) => void;
  refreshToken: string;
  setRefreshToken: (token: string) => void;
  userId: string;
  setUserId: (id: string) => void;
  userFullName: string;
  setUserFullName: (name: string) => void;
  userEmail: string;
  setUserEmail: (email: string) => void;
  userRole: UserRole | '';
  setUserRole: (role: UserRole | '') => void;
  logout: () => Promise<void>;
  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: number) => void;
  courses: Course[];
  enrollments: Enrollment[];
  progress: CourseProgressSummary | null;
  certificates: Certificate[];
  payments: Payment[];
  statusMessage: string;
  setStatusMessage: (msg: string) => void;
  loading: boolean;
  syncAll: (overrideStudentId?: string, overrideCourseId?: string) => Promise<void>;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

function inferTone(msg: string): ToastTone {
  const lower = msg.toLowerCase();
  if (
    lower.includes('error') ||
    lower.includes('no se pudo') ||
    lower.includes('inválid') ||
    lower.includes('falta') ||
    lower.includes('debes') ||
    lower.includes('no encontrado') ||
    lower.includes('solo ') ||
    lower.includes('no tienes')
  ) {
    return 'error';
  }
  if (
    lower.includes('correctamente') ||
    lower.includes('publicado') ||
    lower.includes('completad') ||
    lower.includes('válido') ||
    lower.includes('aprobado') ||
    lower.includes('iniciada') ||
    lower.includes('creada') ||
    lower.includes('subido') ||
    lower.includes('registrado') ||
    lower.includes('agregad')
  ) {
    return 'success';
  }
  return 'info';
}

export function PlatformProvider({ children }: { children: ReactNode }) {
  const [studentId, setStudentIdState] = useState<string>(() => {
    return localStorage.getItem('pf_student_id') || DEFAULT_STUDENT_ID;
  });
  const [courseId, setCourseIdState] = useState<string>(() => {
    return localStorage.getItem('pf_course_id') || DEFAULT_COURSE_ID;
  });
  const [token, setTokenState] = useState<string>(() => {
    return localStorage.getItem('pf_token') || '';
  });
  const [refreshToken, setRefreshTokenState] = useState<string>(() => {
    return localStorage.getItem('pf_refresh_token') || '';
  });
  const [userId, setUserIdState] = useState<string>(() => {
    return localStorage.getItem('pf_user_id') || '';
  });
  const [userFullName, setUserFullNameState] = useState<string>(() => {
    return localStorage.getItem('pf_user_fullname') || '';
  });
  const [userEmail, setUserEmailState] = useState<string>(() => {
    return localStorage.getItem('pf_user_email') || '';
  });
  const [userRole, setUserRoleState] = useState<UserRole | ''>(() => {
    return (localStorage.getItem('pf_user_role') as UserRole | '') || '';
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);

  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [progress, setProgress] = useState<CourseProgressSummary | null>(null);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessageRaw] = useState(
    'Conectando vía API Gateway (Traefik)...',
  );

  // Ensure light theme always applies cleanly
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('pf_dark_mode');
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone?: ToastTone) => {
      const id = toastIdRef.current++;
      const resolvedTone = tone ?? inferTone(message);
      setToasts((prev) => [...prev.slice(-3), { id, message, tone: resolvedTone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const setStatusMessage = useCallback(
    (msg: string) => {
      setStatusMessageRaw(msg);
      notify(msg);
    },
    [notify],
  );

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const setStudentId = useCallback((id: string) => {
    setStudentIdState(id);
    localStorage.setItem('pf_student_id', id);
  }, []);

  const setCourseId = useCallback((id: string) => {
    setCourseIdState(id);
    localStorage.setItem('pf_course_id', id);
  }, []);

  const setToken = useCallback((newToken: string) => {
    setTokenState(newToken);
    if (newToken) {
      localStorage.setItem('pf_token', newToken);
    } else {
      localStorage.removeItem('pf_token');
    }
  }, []);

  const setRefreshToken = useCallback((newRefresh: string) => {
    setRefreshTokenState(newRefresh);
    if (newRefresh) {
      localStorage.setItem('pf_refresh_token', newRefresh);
    } else {
      localStorage.removeItem('pf_refresh_token');
    }
  }, []);

  const setUserId = useCallback((id: string) => {
    setUserIdState(id);
    if (id) {
      localStorage.setItem('pf_user_id', id);
    } else {
      localStorage.removeItem('pf_user_id');
    }
  }, []);

  const setUserFullName = useCallback((name: string) => {
    setUserFullNameState(name);
    if (name) {
      localStorage.setItem('pf_user_fullname', name);
    } else {
      localStorage.removeItem('pf_user_fullname');
    }
  }, []);

  const setUserEmail = useCallback((email: string) => {
    setUserEmailState(email);
    if (email) {
      localStorage.setItem('pf_user_email', email);
    } else {
      localStorage.removeItem('pf_user_email');
    }
  }, []);

  const setUserRole = useCallback((role: UserRole | '') => {
    setUserRoleState(role);
    if (role) {
      localStorage.setItem('pf_user_role', role);
    } else {
      localStorage.removeItem('pf_user_role');
    }
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await platformApi.logout(token);
      } catch {
        // ignore expired token on logout
      }
    }
    setToken('');
    setRefreshToken('');
    setUserId('');
    setUserFullName('');
    setUserEmail('');
    setUserRole('');
    setEnrollments([]);
    setProgress(null);
    setCertificates([]);
    setPayments([]);
    setStatusMessage('Sesión cerrada correctamente.');
  }, [
    token,
    setToken,
    setRefreshToken,
    setUserId,
    setUserFullName,
    setUserEmail,
    setUserRole,
    setStatusMessage,
  ]);

  const syncAll = useCallback(
    async (overrideStudentId?: string, overrideCourseId?: string) => {
      const effectiveStudent =
        userRole === 'ALUMNO' && userId
          ? userId
          : (overrideStudentId ?? studentId).trim();
      let targetCourse = (overrideCourseId ?? courseId).trim();
      setLoading(true);
      setStatusMessageRaw('Consultando microservicios vía Traefik...');

      try {
        const coursesResult = await Promise.allSettled([platformApi.getCourses()]);
        const coursesData = coursesResult[0];
        if (coursesData.status === 'fulfilled') {
          setCourses(coursesData.value);
          if (
            coursesData.value.length > 0 &&
            !coursesData.value.some((c) => c.id === targetCourse)
          ) {
            targetCourse = coursesData.value[0].id;
            setCourseId(targetCourse);
          }
        }

        if (!token) {
          setEnrollments([]);
          setProgress(null);
          setCertificates([]);
          setPayments([]);
          setStatusMessageRaw(
            coursesData.status === 'fulfilled'
              ? 'Catálogo sincronizado. Inicia sesión para ver tus cursos y progreso.'
              : 'No se pudo conectar con el API Gateway.',
          );
          return;
        }

        const [progressData, certsData, paymentsData, enrollmentsData] =
          await Promise.allSettled([
            effectiveStudent && targetCourse
              ? platformApi.getCourseProgress(effectiveStudent, targetCourse, token)
              : Promise.reject(new Error('Falta Student ID o Course ID')),
            effectiveStudent
              ? platformApi.getCertificatesByStudent(effectiveStudent, token)
              : Promise.reject(new Error('Falta Student ID')),
            userRole === 'INSTRUCTOR' || userRole === 'ADMIN'
              ? platformApi.getAllPayments(token)
              : effectiveStudent
                ? platformApi.getPaymentsByStudent(effectiveStudent, token)
                : Promise.reject(new Error('Falta Student ID')),
            platformApi.getMyEnrollments(token),
          ]);

        if (progressData.status === 'fulfilled') setProgress(progressData.value);
        if (certsData.status === 'fulfilled') {
          const raw = certsData.value as unknown as { value?: Certificate[] } | Certificate[];
          setCertificates(Array.isArray(raw) ? raw : raw.value ?? []);
        }
        if (paymentsData.status === 'fulfilled') setPayments(paymentsData.value);
        if (enrollmentsData.status === 'fulfilled') setEnrollments(enrollmentsData.value);

        const failed = [
          coursesData,
          progressData,
          certsData,
          paymentsData,
          enrollmentsData,
        ].filter((r) => r.status === 'rejected').length;

        setStatusMessageRaw(
          failed === 0
            ? 'Datos sincronizados vía API Gateway.'
            : `Sincronización parcial: ${5 - failed}/5 consultas completadas.`,
        );
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : 'Error al sincronizar.');
      } finally {
        setLoading(false);
      }
    },
    [studentId, courseId, setCourseId, token, userRole, userId, setStatusMessage],
  );

  return (
    <PlatformContext.Provider
      value={{
        studentId,
        setStudentId,
        courseId,
        setCourseId,
        token,
        setToken,
        refreshToken,
        setRefreshToken,
        userId,
        setUserId,
        userFullName,
        setUserFullName,
        userEmail,
        setUserEmail,
        userRole,
        setUserRole,
        logout,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        toasts,
        notify,
        dismissToast,
        courses,
        enrollments,
        progress,
        certificates,
        payments,
        statusMessage,
        setStatusMessage,
        loading,
        syncAll,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform debe usarse dentro de PlatformProvider');
  return ctx;
}
