import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';

const COVER_VARIANTS = ['', 'v1', 'v2', 'v3', 'v4'];

export function CatalogPage() {
  const {
    courses,
    courseId,
    setCourseId,
    studentId,
    setStudentId,
    token,
    userId,
    userRole,
    syncAll,
    setStatusMessage,
  } = usePlatform();

  const [selectedCourseId, setSelectedCourseId] = useState(courseId);
  const [amount, setAmount] = useState('299');
  const [currency, setCurrency] = useState('MXN');
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [submitting, setSubmitting] = useState(false);

  const activeCourse = courses.find((c) => c.id === courseId) || courses[0];

  useEffect(() => {
    if (courseId) {
      setSelectedCourseId(courseId);
      const matched = courses.find((c) => c.id === courseId);
      if (matched && typeof matched.price === 'number') {
        setAmount(String(matched.price));
      }
    }
  }, [courseId, courses]);

  async function handlePaymentSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setStatusMessage('Inicia sesión antes de registrar un pago.');
      return;
    }
    const targetCourse = selectedCourseId || courseId;
    const effectiveStudent = userRole === 'ALUMNO' && userId ? userId : studentId.trim();
    if (!effectiveStudent || !targetCourse.trim()) {
      setStatusMessage('Indica el alumno y selecciona un curso.');
      return;
    }

    setSubmitting(true);
    try {
      await platformApi.createPayment(
        {
          studentId: userRole === 'ALUMNO' ? undefined : effectiveStudent,
          courseId: targetCourse.trim(),
          amount: Number(amount) || 0,
          currency: currency.trim() || 'MXN',
          paymentMethod,
        },
        token,
      );
      setCourseId(targetCourse.trim());
      setStatusMessage('Pago registrado correctamente.');
      await syncAll(effectiveStudent, targetCourse.trim());
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo registrar el pago.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="hero-banner">
        <div className="hero-copy">
          <span className="pill">
            <Icon name="leaf" size={13} /> Curso activo
          </span>
          <h2>{activeCourse ? activeCourse.title : 'Tus cursos listos para enseñar'}</h2>
          <p className="muted">
            {activeCourse?.description ||
              'Centraliza ventas, seguimiento de clases y emisión de certificados en una experiencia limpia.'}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn-link primary" to="/alumno">
            Abrir aula del alumno
            <Icon name="arrow" size={16} />
          </Link>
        </div>
      </section>

      <section className="grid-main-side">
        <article className="card">
          <div className="card-header">
            <div>
              <h2>Cursos disponibles</h2>
              <p className="muted">Selecciona con qué curso deseas trabajar.</p>
            </div>
            <span className="pill">{courses.length} cursos</span>
          </div>

          {courses.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Icon name="book" size={24} />
              </div>
              <strong>Aún no hay cursos cargados</strong>
              <p className="muted">Pulsa "Sincronizar ahora" o publica uno desde el panel del profesor.</p>
            </div>
          ) : (
            <div className="course-cards">
              {courses.map((course, index) => {
                const isSelected = course.id === courseId;
                return (
                  <div
                    key={course.id}
                    className={isSelected ? 'course-tile selected' : 'course-tile'}
                  >
                    <div
                      className={`course-cover ${COVER_VARIANTS[index % COVER_VARIANTS.length]}`}
                    >
                      <span className="pill">{isSelected ? 'En uso' : 'Video'}</span>
                      <span className="price-tag">
                        {typeof course.price === 'number' ? `$${course.price}` : 'Incluido'}
                      </span>
                      <span className="course-glyph">{course.title.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="course-body">
                      <strong>{course.title}</strong>
                      <p className="muted">
                        {course.description || 'Lecciones en video con progreso y certificado.'}
                      </p>
                      <div className="course-meta">
                        <span>
                          <Icon name="play" size={13} /> Video
                        </span>
                        <span>
                          <Icon name="award" size={13} /> Certificado
                        </span>
                      </div>
                    </div>
                    <div className="course-actions">
                      <button
                        type="button"
                        className={isSelected ? 'primary' : ''}
                        style={{ flex: 1 }}
                        onClick={() => {
                          setCourseId(course.id);
                          setSelectedCourseId(course.id);
                          setStatusMessage(`Curso activo: ${course.title}`);
                        }}
                      >
                        {isSelected && <Icon name="check" size={15} />}
                        {isSelected ? 'Seleccionado' : 'Seleccionar'}
                      </button>
                      <Link className="btn-link" to="/alumno">
                        Ver clase
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="card sticky">
          <div className="card-header">
            <div>
              <h2>Registrar cobro</h2>
              <p className="muted">Vincula un pago a un alumno sin hojas de cálculo.</p>
            </div>
            <span className="pill warm">
              <Icon name="card" size={13} /> Pagos
            </span>
          </div>

          <form onSubmit={handlePaymentSubmit} className="form-grid">
            {userRole !== 'ALUMNO' && (
              <label>
                Alumno (ID)
                <input value={studentId} onChange={(e) => setStudentId(e.target.value)} required />
              </label>
            )}
            <label>
              Curso
              <select
                value={selectedCourseId || courseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
              >
                {courses.length > 0 ? (
                  courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))
                ) : (
                  <option value={courseId}>Curso actual</option>
                )}
              </select>
            </label>
            <div className="grid-2">
              <label>
                Monto
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </label>
              <label>
                Moneda
                <input value={currency} onChange={(e) => setCurrency(e.target.value)} required />
              </label>
            </div>
            <label>
              Método de pago
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="CARD">Tarjeta</option>
                <option value="TRANSFER">Transferencia</option>
                <option value="CASH">Efectivo</option>
              </select>
            </label>
            <button type="submit" className="primary block" disabled={submitting}>
              {submitting ? 'Registrando...' : 'Registrar pago'}
            </button>
          </form>
        </article>
      </section>
    </>
  );
}
