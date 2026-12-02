import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';
import { AuthUser } from '../types/platform';

export function ProfilePage() {
  const {
    token,
    userFullName,
    userEmail,
    userRole,
    openAuthModal,
    logout,
    courses,
    enrollments,
    certificates,
    payments,
  } = usePlatform();

  const [profile, setProfile] = useState<AuthUser | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadMe() {
      if (!token) {
        setProfile(null);
        return;
      }
      setLoadingProfile(true);
      try {
        const me = await platformApi.me(token);
        if (!cancelled) setProfile(me);
      } catch {
        if (!cancelled) setProfile(null);
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    }
    void loadMe();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!token) {
    return (
      <article className="card">
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name="user" size={26} />
          </div>
          <strong>Inicia sesión para ver tu perfil</strong>
          <p className="muted">
            Aquí podrás consultar tus datos de cuenta, inscripciones, pagos y diplomas PDF.
          </p>
          <button type="button" className="primary" onClick={() => openAuthModal('login')}>
            Iniciar sesión
          </button>
        </div>
      </article>
    );
  }

  const courseMap = new Map(courses.map((c) => [c.id, c.title]));
  const displayName = profile?.fullName || userFullName || 'Usuario';
  const displayEmail = profile?.email || userEmail;
  const displayRole = profile?.role || userRole || 'ALUMNO';

  return (
    <div className="stack">
      <section className="grid-2">
        <article className="card">
          <div className="card-header">
            <div>
              <h2>Datos de tu cuenta</h2>
              <p className="muted">Información validada desde auth-service (`/auth/me`).</p>
            </div>
            <span className="pill">{displayRole}</span>
          </div>

          <div className="user-chip">
            <div className="avatar">{displayName.charAt(0)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>{displayName}</strong>
              <p className="muted">{displayEmail}</p>
            </div>
            <button type="button" onClick={() => void logout()}>
              <Icon name="logout" size={15} /> Cerrar sesión
            </button>
          </div>

          {loadingProfile ? (
            <p className="muted">Cargando perfil...</p>
          ) : (
            <div className="summary-strip">
              <div>
                <b>{enrollments.length}</b>
                <span>Cursos inscritos</span>
              </div>
              <div>
                <b>{certificates.length}</b>
                <span>Certificados</span>
              </div>
              <div>
                <b>{payments.length}</b>
                <span>Pagos</span>
              </div>
            </div>
          )}
        </article>

        <article className="card">
          <div className="card-header">
            <div>
              <h2>Mis certificados PDF</h2>
              <p className="muted">Descarga tus diplomas emitidos en cualquier momento.</p>
            </div>
            <span className="pill gold">{certificates.length}</span>
          </div>

          {certificates.length === 0 ? (
            <div className="empty-state compact">
              <p className="muted">
                Aún no tienes diplomas emitidos. Completa un curso al 100% en{' '}
                <Link to="/alumno">Mi Aula</Link>.
              </p>
            </div>
          ) : (
            <div className="form-grid">
              {certificates.map((cert) => (
                <div key={cert.id} className="activity-row">
                  <div>
                    <strong>{cert.courseTitle || courseMap.get(cert.courseId) || 'Curso'}</strong>
                    <div className="muted">{cert.certificateCode}</div>
                  </div>
                  <a
                    className="btn-link primary"
                    href={platformApi.getCertificatePdfUrl(cert.certificateCode)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Icon name="award" size={15} /> PDF
                  </a>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <article className="card">
        <div className="card-header">
          <div>
            <h2>Historial de pagos</h2>
            <p className="muted">
              {displayRole === 'ALUMNO'
                ? 'Tus compras registradas en la plataforma.'
                : 'Últimos pagos registrados en la plataforma.'}
            </p>
          </div>
          <span className="pill">{payments.length} registros</span>
        </div>

        {payments.length === 0 ? (
          <div className="empty-state compact">
            <p className="muted">No hay pagos registrados todavía.</p>
          </div>
        ) : (
          <div className="form-grid">
            {payments.map((pay) => (
              <div key={pay.id} className="activity-row">
                <div>
                  <strong>{courseMap.get(pay.courseId) || `Curso ${pay.courseId.slice(0, 8)}`}</strong>
                  <div className="muted">
                    {pay.paymentMethod || 'CARD'} · {new Date(pay.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="row-gap">
                  <strong>
                    {pay.amount} {pay.currency}
                  </strong>
                  <span className={pay.status === 'COMPLETED' ? 'pill' : 'pill warm'}>
                    {pay.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
