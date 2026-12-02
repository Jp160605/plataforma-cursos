import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { platformApi } from '../services/platformApi';
import {
  Certificate,
  Course,
  CourseProgressSummary,
  Payment,
  UserRole,
} from '../types/platform';

const DEFAULT_STUDENT_ID = '2b1499bd-affe-42a6-a9c7-a955af65ee84';
const DEFAULT_COURSE_ID = '1e8160ee-7b91-4c58-97d6-c58ef095ec44';

interface PlatformContextValue {
  darkMode: boolean;
  toggleDarkMode: () => void;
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
  courses: Course[];
  progress: CourseProgressSummary | null;
  certificates: Certificate[];
  payments: Payment[];
  statusMessage: string;
  setStatusMessage: (msg: string) => void;
  loading: boolean;
  syncAll: (overrideStudentId?: string, overrideCourseId?: string) => Promise<void>;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: ReactNode }) {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('pf_dark_mode') === 'true';
  });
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

  const [courses, setCourses] = useState<Course[]>([]);
  const [progress, setProgress] = useState<CourseProgressSummary | null>(null);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Listo para sincronizar con los microservicios (3001-3005).',
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('pf_dark_mode', String(darkMode));
  }, [darkMode]);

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
    setUserRole('');
    setProgress(null);
    setCertificates([]);
    setPayments([]);
    setStatusMessage('Sesión cerrada y refresh token revocado.');
  }, [token, setToken, setRefreshToken, setUserId, setUserFullName, setUserRole]);

  const syncAll = useCallback(
    async (overrideStudentId?: string, overrideCourseId?: string) => {
      const effectiveStudent =
        userRole === 'ALUMNO' && userId
          ? userId
          : (overrideStudentId ?? studentId).trim();
      let targetCourse = (overrideCourseId ?? courseId).trim();
      setLoading(true);
      setStatusMessage('Consultando microservicios...');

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
          setProgress(null);
          setCertificates([]);
          setPayments([]);
          setStatusMessage(
            coursesData.status === 'fulfilled'
              ? 'Catálogo cargado. Inicia sesión en Panel Profesor/Acceso para consultar progreso, pagos y certificados.'
              : 'No se pudo conectar con courses-service.',
          );
          return;
        }

        const [progressData, certsData, paymentsData] = await Promise.allSettled([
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
        ]);

        if (progressData.status === 'fulfilled') setProgress(progressData.value);
        if (certsData.status === 'fulfilled') {
          const raw = certsData.value as unknown as { value?: Certificate[] } | Certificate[];
          setCertificates(Array.isArray(raw) ? raw : raw.value ?? []);
        }
        if (paymentsData.status === 'fulfilled') setPayments(paymentsData.value);

        const failed = [coursesData, progressData, certsData, paymentsData].filter(
          (r) => r.status === 'rejected',
        ).length;

        setStatusMessage(
          failed === 0
            ? 'Datos sincronizados desde los microservicios.'
            : `Sincronización parcial: ${4 - failed}/4 consultas completadas.`,
        );
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : 'Error al sincronizar.');
      } finally {
        setLoading(false);
      }
    },
    [studentId, courseId, setCourseId, token, userRole, userId],
  );

  return (
    <PlatformContext.Provider
      value={{
        darkMode,
        toggleDarkMode: () => setDarkMode((prev) => !prev),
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
        courses,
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
