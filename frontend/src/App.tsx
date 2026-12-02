import { useEffect } from 'react';
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Icon, type IconName } from './components/Icon';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { CatalogPage } from './pages/CatalogPage';
import { InstructorPage } from './pages/InstructorPage';
import { StudentPage } from './pages/StudentPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';

function PageHeading() {
  const { pathname } = useLocation();
  if (pathname === '/alumno') {
    return {
      eyebrow: 'Alumno',
      title: 'Aula del Alumno',
      subtitle: 'Reproduce tus clases, registra tu progreso y descarga tu certificado.',
    };
  }
  if (pathname === '/verificar') {
    return {
      eyebrow: 'Certificados',
      title: 'Verificación de Certificados',
      subtitle: 'Valida la autenticidad de cada diploma emitido al completar un curso.',
    };
  }
  if (pathname === '/instructor') {
    return {
      eyebrow: 'Profesor',
      title: 'Estudio del Profesor',
      subtitle: 'Publica nuevos cursos en video y supervisa el avance y cobros de tus alumnos.',
    };
  }
  return {
    eyebrow: 'Catálogo',
    title: 'Catálogo e Inscripciones',
    subtitle: 'Explora los cursos disponibles y gestiona pagos sin hojas de cálculo.',
  };
}

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Cursos y Pagos', icon: 'book', end: true },
  { to: '/alumno', label: 'Mi Aula (Alumno)', icon: 'play' },
  { to: '/verificar', label: 'Certificados', icon: 'award' },
  { to: '/instructor', label: 'Panel Profesor', icon: 'chalk' },
];

function Shell() {
  const {
    darkMode,
    toggleDarkMode,
    statusMessage,
    loading,
    syncAll,
    courses,
    progress,
    certificates,
    payments,
  } = usePlatform();

  const heading = PageHeading();
  const totalIncome = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  useEffect(() => {
    syncAll();
  }, [syncAll]);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div>
          <div className="brand">
            <div className="brand-logo">
              <Icon name="leaf" size={22} />
            </div>
            <div>
              <span className="brand-title">AulaNatural</span>
              <span className="brand-sub">Cursos & Certificados</span>
            </div>
          </div>

          <div className="nav-label">Navegación</div>
          <nav className="side-nav">
            {NAV.map((item) => (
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
          <button type="button" onClick={toggleDarkMode}>
            <Icon name={darkMode ? 'sun' : 'moon'} size={16} />
            {darkMode ? 'Modo claro' : 'Modo oscuro'}
          </button>
        </div>
      </aside>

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
                {progress ? `${progress.completedLessons} / ${progress.trackedLessons}` : '0'}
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
          </Routes>
        </main>
      </div>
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
