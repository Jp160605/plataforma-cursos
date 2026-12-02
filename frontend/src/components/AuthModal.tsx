import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';
import { Icon } from './Icon';

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    setToken,
    setRefreshToken,
    setUserId,
    setUserFullName,
    setUserEmail,
    setUserRole,
    setStudentId,
    notify,
  } = usePlatform();

  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'ALUMNO' | 'INSTRUCTOR'>('ALUMNO');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(authModalMode);
  }, [authModalMode, authModalOpen]);

  if (!authModalOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (mode === 'register' && !fullName.trim()) {
      notify('Escribe tu nombre completo para registrarte.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await platformApi.login({ email: email.trim(), password })
          : await platformApi.register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              role,
            });

      setToken(res.accessToken);
      setRefreshToken(res.refreshToken);
      setUserId(res.user.id);
      setUserFullName(res.user.fullName);
      setUserEmail(res.user.email);
      setUserRole(res.user.role);

      if (res.user.role === 'ALUMNO') {
        setStudentId(res.user.id);
      }

      notify(
        mode === 'login'
          ? `¡Bienvenido de nuevo, ${res.user.fullName}!`
          : `Cuenta creada correctamente como ${res.user.role}.`,
        'success',
      );
      setPassword('');
      closeAuthModal();

      if (res.user.role === 'INSTRUCTOR' || res.user.role === 'ADMIN') {
        navigate('/instructor');
      } else {
        navigate('/alumno');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error de autenticación.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="Acceso de usuario">
        <div className="card-header" style={{ marginBottom: '16px' }}>
          <div>
            <h2 style={{ margin: 0 }}>
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
            </h2>
            <p className="muted" style={{ marginTop: '4px' }}>
              {mode === 'login'
                ? 'Accede a tus cursos, progreso y certificados.'
                : 'Regístrate como Alumno o Profesor.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={closeAuthModal}
            aria-label="Cerrar ventana"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="segmented" style={{ marginBottom: '16px' }}>
          <button
            type="button"
            className={mode === 'login' ? 'primary' : ''}
            onClick={() => setMode('login')}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'primary' : ''}
            onClick={() => setMode('register')}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          {mode === 'register' && (
            <>
              <label>
                Nombre completo
                <input
                  placeholder="Ej. Ana García"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </label>
              <label>
                Tipo de cuenta
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'ALUMNO' | 'INSTRUCTOR')}
                >
                  <option value="ALUMNO">Alumno</option>
                  <option value="INSTRUCTOR">Profesor (Instructor)</option>
                </select>
              </label>
            </>
          )}
          <label>
            Correo electrónico
            <input
              type="email"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Contraseña (mín. 6 caracteres)
            <input
              type="password"
              minLength={6}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button type="submit" className="primary block" disabled={submitting}>
            {submitting
              ? 'Procesando...'
              : mode === 'login'
                ? 'Entrar'
                : 'Crear cuenta'}
          </button>
        </form>
      </div>
    </div>
  );
}
