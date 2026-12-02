import { useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AuthModal } from './components/AuthModal';
import { Icon, type IconName } from './components/Icon';
import { ToastStack } from './components/ToastStack';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { CatalogPage } from './pages/CatalogPage';
import { InstructorPage } from './pages/InstructorPage';
import { ProfilePage } from './pages/ProfilePage';
import { StudentPage } from './pages/StudentPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';

function PageHeading() {
  const { pathname } = useLocation();
  if (pathname === '/alumno') {
    return {
      eyebrow: 'Alumno',
      title: 'Aula del Alumno',
      subtitle: 'Reproduce tus clases, responde quizzes, registra tu avance y descarga tu certificado.',
    };
  }
  if (pathname === '/verificar') {
    return {
      eyebrow: 'Certificados',
      title: 'Verificación de Certificados',
      subtitle: 'Valida la autenticidad de cualquier diploma público por código.',
    };
  }
  if (pathname === '/instructor') {
    return {
      eyebrow: 'Profesor',
      title: 'Estudio del Profesor',
      subtitle: 'Publica cursos, sube videos a S3, crea quizzes y supervisa alumnos y ventas.',
    };
  }
  if (pathname === '/perfil') {
    return {
      eyebrow: 'Cuenta',
      title: 'Mi Perfil',
      subtitle: 'Consulta los datos de tu cuenta, historial de pagos y diplomas emitidos.',
    };
  }
  return {
    eyebrow: 'Catálogo',
    title: 'Catálogo e Inscripciones',
    subtitle: 'Explora los cursos disponibles e inscríbete al instante.',
  };
}

function Shell() {
  const {
    token,
    userFullName,
    userEmail,
    userRole,
    openAuthModal,
    logout,
    statusMessage,
    loading,
    syncAll,
    courses,
    progress,
    certificates,
    payments,
  } = usePlatform();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const heading = PageHeading();
  const totalIncome = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const isInstructor = userRole === 'INSTRUCTOR' || userRole === 'ADMIN';
  const displayName = userFullName || userEmail || 'Invitado';

  const navItems: { to: string; label: string; icon: IconName; end?: boolean }[] = [
    { to: '/', label: 'Cursos y Pagos', icon: 'book', end: true },
    { to: '/alumno', label: 'Mi Aula (Alumno)', icon: 'play' },
    { to: '/verificar', label: 'Certificados', icon: 'award' },
    ...(userRole !== 'ALUMNO'
      ? [{ to: '/instructor', label: 'Panel Profesor', icon: 'chalk' as IconName }]
      : []),
    ...(token ? [{ to: '/perfil', label: 'Mi Perfil', icon: 'user' as IconName }] : []),
  ];

  useEffect(() => {
    void syncAll();
  }, [syncAll]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    navigate('/');
  }

  return (
    <div className={sidebarOpen ? 'layout' : 'layout sidebar-hidden'}>
      <aside className="sidebar" aria-hidden={!sidebarOpen}>
        <div>
          <div className="brand">
            <div className="brand-logo">
              <Icon name="award" size={22} />
            </div>
            <div>
              <span className="brand-title">AulaPro</span>
              <span className="brand-sub">Cursos & Certificados</span>
            </div>
          </div>

          <div className="nav-label">Navegación</div>
          <nav className="side-nav">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? 'side-link active' : 'side-link')}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="status-line">
            <span className={loading ? 'live-dot busy' : 'live-dot'} />
            <span>{statusMessage}</span>
          </div>
        </div>
      </aside>

      <div className="content-shell">
        <nav className="top-navbar" aria-label="Barra superior">
          <div className="navbar-left">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSidebarOpen((prev) => !prev)}
              title={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
              aria-label={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
            >
              <Icon name="sidebar" size={19} />
            </button>
            {!sidebarOpen && (
              <Link to="/" className="navbar-brand-mini">
                <Icon name="award" size={18} />
                <span>AulaPro</span>
              </Link>
            )}
          </div>

          <div className="navbar-right" ref={menuRef}>
            {token ? (
              <div className="navbar-user-badge">
                <span className="navbar-avatar">{displayName.charAt(0)}</span>
                <div className="navbar-user-meta">
                  <strong>{displayName}</strong>
                  <span>{userRole || 'USUARIO'}</span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="primary"
                onClick={() => openAuthModal('login')}
              >
                <Icon name="user" size={16} /> Iniciar sesión
              </button>
            )}

            <button
              type="button"
              className="icon-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Menú de usuario"
              title="Menú de usuario"
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={20} />
            </button>

            {menuOpen && (
              <div className="nav-dropdown" role="menu">
                <div className="nav-dropdown-header">
                  <strong>{token ? displayName : 'Modo invitado'}</strong>
                  <span>
                    {token ? `${userEmail} · ${userRole}` : 'Inicia sesión para guardar tu avance'}
                  </span>
                </div>

                {token ? (
                  <>
                    {isInstructor ? (
                      <>
                        <Link to="/instructor" className="dropdown-item" role="menuitem">
                          <Icon name="chalk" size={16} /> Panel Profesor
                        </Link>
                        <Link to="/" className="dropdown-item" role="menuitem">
                          <Icon name="book" size={16} /> Catálogo de cursos
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link to="/alumno" className="dropdown-item" role="menuitem">
                          <Icon name="play" size={16} /> Mis cursos
                        </Link>
                        <Link to="/" className="dropdown-item" role="menuitem">
                          <Icon name="card" size={16} /> Cursos y pagos
                        </Link>
                      </>
                    )}

                    <Link to="/perfil" className="dropdown-item" role="menuitem">
                      <Icon name="user" size={16} /> Mi perfil
                    </Link>
                    <Link to="/verificar" className="dropdown-item" role="menuitem">
                      <Icon name="award" size={16} /> Verificar certificado
                    </Link>
                    <div className="dropdown-sep" />
                    <button
                      type="button"
                      className="dropdown-item danger"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                    >
                      <Icon name="logout" size={16} /> Cerrar sesión
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        openAuthModal('login');
                      }}
                    >
                      <Icon name="user" size={16} /> Iniciar sesión
                    </button>
                    <button
                      type="button"
                      className="dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        openAuthModal('register');
                      }}
                    >
                      <Icon name="plus" size={16} /> Crear cuenta
                    </button>
                    <div className="dropdown-sep" />
                    <Link to="/" className="dropdown-item" role="menuitem">
                      <Icon name="book" size={16} /> Cursos y pagos
                    </Link>
                    <Link to="/verificar" className="dropdown-item" role="menuitem">
                      <Icon name="award" size={16} /> Verificar certificado
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </nav>

        <div className="main-area">
          <header className="top-header">
            <div>
              <span className="eyebrow">{heading.eyebrow}</span>
              <h1>{heading.title}</h1>
              <p className="muted">{heading.subtitle}</p>
            </div>
            <button type="button" className="primary" onClick={() => syncAll()} disabled={loading}>
              <Icon name="refresh" size={16} />
              {loading ? 'Sincronizando...' : 'Sincronizar ahora'}
            </button>
          </header>

          <section className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-icon">
                <Icon name="book" size={22} />
              </div>
              <div>
                <div className="kpi-label">Cursos disponibles</div>
                <div className="kpi-value">{courses.length}</div>
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-icon warm">
                <Icon name="check" size={22} />
              </div>
              <div>
                <div className="kpi-label">Lecciones completadas</div>
                <div className="kpi-value">
                  {progress
                    ? `${progress.completedLessons} / ${progress.totalLessons ?? progress.trackedLessons}`
                    : '0'}
                </div>
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-icon gold">
                <Icon name="award" size={22} />
              </div>
              <div>
                <div className="kpi-label">Certificados emitidos</div>
                <div className="kpi-value">{certificates.length}</div>
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-icon">
                <Icon name="wallet" size={22} />
              </div>
              <div>
                <div className="kpi-label">Cobros registrados</div>
                <div className="kpi-value">${totalIncome.toFixed(2)}</div>
              </div>
            </div>
          </section>

          <main>
            <Routes>
              <Route path="/" element={<CatalogPage />} />
              <Route path="/alumno" element={<StudentPage />} />
              <Route path="/verificar" element={<VerifyCertificatePage />} />
              <Route path="/instructor" element={<InstructorPage />} />
              <Route path="/perfil" element={<ProfilePage />} />
            </Routes>
          </main>
        </div>
      </div>

      <AuthModal />
      <ToastStack />
    </div>
  );
}

export function App() {
  return (
    <PlatformProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Shell />
      </BrowserRouter>
    </PlatformProvider>
  );
}

export default App;
