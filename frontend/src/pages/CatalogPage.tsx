import { FormEvent, useEffect, useMemo, useState } from 'react';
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
    openAuthModal,
    syncAll,
    setStatusMessage,
  } = usePlatform();

  const [searchQuery, setSearchQuery] = useState('');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');

  const [selectedCourseId, setSelectedCourseId] = useState(courseId);
  const [amount, setAmount] = useState('299');
  const [currency, setCurrency] = useState('MXN');
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [submitting, setSubmitting] = useState(false);

  const activeCourse = courses.find((c) => c.id === courseId) || courses[0];

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((course) => {
      const matchesText =
        !q ||
        course.title.toLowerCase().includes(q) ||
        (course.description || '').toLowerCase().includes(q);
      const price = Number(course.price ?? 0);
      const matchesPrice =
        priceFilter === 'all' ||
        (priceFilter === 'free' && price === 0) ||
        (priceFilter === 'paid' && price > 0);
      return matchesText && matchesPrice;
    });
  }, [courses, searchQuery, priceFilter]);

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
      openAuthModal('login');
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
      setStatusMessage('Pago registrado. Procesando inscripción automática vía RabbitMQ...');
      await syncAll(effectiveStudent, targetCourse.trim());
      setTimeout(() => {
        void syncAll(effectiveStudent, targetCourse.trim());
      }, 800);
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
            <Icon name="book" size={13} /> Curso destacado
          </span>
          <h2>{activeCourse ? activeCourse.title : 'Aprende a tu ritmo con certificados verificables'}</h2>
          <p className="muted">
            {activeCourse?.description ||
              'Explora el catálogo, inscríbete al instante, evalúa tus conocimientos y descarga tu diploma PDF oficial.'}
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
              <p className="muted">Busca, filtra y selecciona el curso con el que deseas trabajar.</p>
            </div>
            <span className="pill">
              {filteredCourses.length} de {courses.length}
            </span>
          </div>

          <div className="catalog-toolbar">
            <div className="search-box">
              <Icon name="search" size={16} />
              <input
                type="search"
                placeholder="Buscar curso por nombre o descripción..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as 'all' | 'free' | 'paid')}
              style={{ width: 'auto', minWidth: '150px' }}
              aria-label="Filtrar por precio"
            >
              <option value="all">Todos los precios</option>
              <option value="free">Gratis ($0)</option>
              <option value="paid">De pago</option>
            </select>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Icon name="book" size={24} />
              </div>
              <strong>
                {courses.length === 0
                  ? 'Aún no hay cursos cargados'
                  : 'Ningún curso coincide con tu búsqueda'}
              </strong>
              <p className="muted">
                {courses.length === 0
                  ? 'Pulsa "Sincronizar ahora" o publica uno desde el Panel Profesor.'
                  : 'Prueba limpiando los filtros o cambiando las palabras clave.'}
              </p>
            </div>
          ) : (
            <div className="course-cards">
              {filteredCourses.map((course, index) => {
                const isSelected = course.id === courseId;
                const totalLessons = (course.modules ?? []).reduce(
                  (acc, m) => acc + (m.lessons?.length ?? 0),
                  0,
                );
                return (
                  <div
                    key={course.id}
                    className={isSelected ? 'course-tile selected' : 'course-tile'}
                  >
                    <div
                      className={`course-cover ${COVER_VARIANTS[index % COVER_VARIANTS.length]}`}
                    >
                      <span className="pill">{isSelected ? 'En uso' : 'Curso'}</span>
                      <span className="price-tag">
                        {Number(course.price ?? 0) > 0 ? `$${course.price}` : 'Gratis'}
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
                          <Icon name="play" size={13} /> {totalLessons} clases
                        </span>
                        <span>
                          <Icon name="award" size={13} /> Certificado PDF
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
              <h2>Inscripción y pago</h2>
              <p className="muted">Al completar el pago te inscribes automáticamente al curso.</p>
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
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCourseId(id);
                  const matched = courses.find((c) => c.id === id);
                  if (matched && typeof matched.price === 'number') {
                    setAmount(String(matched.price));
                  }
                }}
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
              {submitting
                ? 'Registrando...'
                : token
                  ? 'Confirmar pago e inscribirme'
                  : 'Iniciar sesión para pagar'}
            </button>
          </form>
        </article>
      </section>
    </>
  );
}
