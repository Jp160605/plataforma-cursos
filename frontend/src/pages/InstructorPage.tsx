import { FormEvent, useState } from 'react';
import { Icon } from '../components/Icon';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';

export function InstructorPage() {
  const {
    token,
    setToken,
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
    studentId,
    setStudentId,
    courses,
    progress,
    certificates,
    payments,
    syncAll,
    setStatusMessage,
  } = usePlatform();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [registerRole, setRegisterRole] = useState<'INSTRUCTOR' | 'ALUMNO'>('INSTRUCTOR');
  const [email, setEmail] = useState(userEmail);
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('499');
  const [courseLoading, setCourseLoading] = useState(false);

  const canManageCourses = userRole === 'INSTRUCTOR' || userRole === 'ADMIN';

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    if (authMode === 'register' && !fullName.trim()) {
      setStatusMessage('Escribe tu nombre completo para registrarte.');
      return;
    }

    setAuthLoading(true);
    try {
      const res =
        authMode === 'login'
          ? await platformApi.login({ email: email.trim(), password })
          : await platformApi.register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              role: registerRole,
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

      setStatusMessage(
        authMode === 'login'
          ? `Sesión iniciada: ${res.user.fullName} (${res.user.role}).`
          : `Cuenta creada: ${res.user.fullName} (${res.user.role}).`,
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error de acceso.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleCreateCourse(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setStatusMessage('Escribe el nombre del curso.');
      return;
    }
    if (!token || !userId) {
      setStatusMessage('Inicia sesión como INSTRUCTOR o ADMIN antes de publicar un curso.');
      return;
    }
    if (!canManageCourses) {
      setStatusMessage('Tu rol actual es ALUMNO. Solo INSTRUCTOR o ADMIN pueden publicar cursos.');
      return;
    }

    setCourseLoading(true);
    try {
      const created = await platformApi.createCourse(
        {
          title: title.trim(),
          description: description.trim() || undefined,
          price: Number(price) || 0,
          status: 'PUBLISHED',
        },
        token,
      );
      setTitle('');
      setDescription('');
      setStatusMessage(`Curso publicado en el catálogo: ${created.title}`);
      await syncAll(undefined, created.id);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo publicar el curso.');
    } finally {
      setCourseLoading(false);
    }
  }

  const totalRevenue = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

  return (
    <section className="grid-2">
      <article className="card">
        <div className="card-header">
          <div>
            <h2>Nuevo curso en video</h2>
            <p className="muted">Publica un curso y hazlo disponible de inmediato.</p>
          </div>
          <span className="pill">
            <Icon name="book" size={13} /> Catálogo
          </span>
        </div>

        <form onSubmit={handleCreateCourse} className="form-grid">
          <label>
            Nombre del curso
            <input
              placeholder="Ej. Taller Práctico de Finanzas Personales"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>
          <label>
            Descripción
            <input
              placeholder="Resumen claro para tus alumnos"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label>
            Precio
            <input
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="primary block"
            disabled={courseLoading || !canManageCourses}
          >
            <Icon name="plus" size={16} />
            {courseLoading
              ? 'Publicando...'
              : canManageCourses
                ? 'Publicar curso'
                : 'Inicia sesión como INSTRUCTOR'}
          </button>
        </form>

        <div className="divider" />
        <div className="section-title">
          <span>Alumno monitoreado</span>
          <span>{studentId.slice(0, 8)}…</span>
        </div>
        <div className="summary-strip">
          <div>
            <b>{courses.length}</b>
            <span>Cursos</span>
          </div>
          <div>
            <b>{progress?.completedLessons ?? 0}</b>
            <span>Clases vistas</span>
          </div>
          <div>
            <b>{certificates.length}</b>
            <span>Certificados</span>
          </div>
          <div>
            <b>${totalRevenue.toFixed(2)}</b>
            <span>En cobros</span>
          </div>
        </div>
      </article>

      <article className="card">
        <div className="card-header">
          <div>
            <h2>Acceso y sesión</h2>
            <p className="muted">
              {token
                ? `Sesión activa: ${userFullName || userEmail} (${userRole || 'USUARIO'})`
                : 'Inicia sesión o crea una cuenta de profesor o alumno.'}
            </p>
          </div>
          <span className="pill warm">
            <Icon name={token ? 'shield' : 'lock'} size={13} />
            {token ? userRole || 'Conectado' : 'Invitado'}
          </span>
        </div>

        {token && (
          <div className="user-chip">
            <div className="avatar">{(userFullName || userEmail || 'U').charAt(0)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ fontSize: '0.92rem' }}>
                {userFullName || userEmail || 'Usuario'}
              </strong>
              <p className="muted">
                {userRole === 'INSTRUCTOR' || userRole === 'ADMIN'
                  ? 'Puedes publicar cursos y supervisar alumnos.'
                  : 'Sesión de alumno activa (tu ID se aplica automáticamente).'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void logout();
              }}
            >
              <Icon name="logout" size={15} /> Salir
            </button>
          </div>
        )}

        <div className="segmented">
          <button
            type="button"
            onClick={() => setAuthMode('login')}
            className={authMode === 'login' ? 'primary' : ''}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => setAuthMode('register')}
            className={authMode === 'register' ? 'primary' : ''}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleAuthSubmit} className="form-grid">
          {authMode === 'register' && (
            <>
              <label>
                Nombre completo
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </label>
              <label>
                Rol
                <select
                  value={registerRole}
                  onChange={(e) =>
                    setRegisterRole(e.target.value as 'INSTRUCTOR' | 'ALUMNO')
                  }
                >
                  <option value="INSTRUCTOR">Instructor (Profesor)</option>
                  <option value="ALUMNO">Alumno</option>
                </select>
              </label>
            </>
          )}
          <label>
            Correo electrónico
            <input
              type="email"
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button type="submit" className="primary block" disabled={authLoading}>
            {authLoading
              ? 'Procesando...'
              : authMode === 'login'
                ? 'Entrar al estudio'
                : 'Crear cuenta'}
          </button>
        </form>
      </article>
    </section>
  );
}
