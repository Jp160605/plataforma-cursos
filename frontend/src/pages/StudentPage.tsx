import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';

interface FlatLesson {
  id: string;
  title: string;
  content?: string;
  videoUrl?: string;
  moduleTitle: string;
}

export function StudentPage() {
  const {
    token,
    userId,
    userRole,
    studentId,
    setStudentId,
    courseId,
    courses,
    progress,
    certificates,
    payments,
    syncAll,
    setStatusMessage,
  } = usePlatform();

  const activeCourse = courses.find((c) => c.id === courseId);

  const courseLessons = useMemo<FlatLesson[]>(() => {
    const modules = [...(activeCourse?.modules ?? [])].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0),
    );
    return modules.flatMap((mod) =>
      [...(mod.lessons ?? [])]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          content: lesson.content,
          videoUrl: lesson.videoUrl,
          moduleTitle: mod.title,
        })),
    );
  }, [activeCourse]);

  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [savingLesson, setSavingLesson] = useState(false);

  useEffect(() => {
    if (courseLessons.length === 0) {
      setSelectedLessonId('');
      return;
    }
    if (!courseLessons.some((l) => l.id === selectedLessonId)) {
      setSelectedLessonId(courseLessons[0].id);
    }
  }, [courseLessons, selectedLessonId]);

  const currentLesson =
    courseLessons.find((l) => l.id === selectedLessonId) || courseLessons[0] || null;

  const completedLessonIds = useMemo(() => {
    const records = progress?.lessons ?? [];
    return new Set(records.filter((r) => r.completed).map((r) => r.lessonId));
  }, [progress]);

  const completedCount =
    courseLessons.length > 0
      ? courseLessons.filter((l) => completedLessonIds.has(l.id)).length
      : (progress?.completedLessons ?? 0);
  const totalCount =
    courseLessons.length > 0 ? courseLessons.length : (progress?.trackedLessons ?? 0);
  const percentage =
    totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;

  async function handleCompleteLesson(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setStatusMessage('Inicia sesión primero para guardar tu avance.');
      return;
    }
    const effectiveStudentId = userRole === 'ALUMNO' && userId ? userId : studentId.trim();
    if (!effectiveStudentId || !courseId.trim()) {
      setStatusMessage('Falta identificar al alumno o el curso.');
      return;
    }
    if (!currentLesson) {
      setStatusMessage('Este curso aún no tiene lecciones registradas.');
      return;
    }

    setSavingLesson(true);
    try {
      await platformApi.markLessonCompleted(
        {
          studentId: userRole === 'ALUMNO' ? undefined : effectiveStudentId,
          courseId: courseId.trim(),
          lessonId: currentLesson.id,
          completed: true,
        },
        token,
      );
      setStatusMessage(`Lección completada: ${currentLesson.title}`);
      await syncAll(effectiveStudentId, courseId.trim());
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo guardar el avance.');
    } finally {
      setSavingLesson(false);
    }
  }

  return (
    <section className="grid-main-side">
      <article className="card">
        <div className="video-stage">
          <div className="row-gap" style={{ justifyContent: 'space-between' }}>
            <span className="pill">{activeCourse?.title || 'Sin curso seleccionado'}</span>
            <span className="pill warm">
              <Icon name="clock" size={13} />{' '}
              {currentLesson ? currentLesson.moduleTitle : 'Sin lecciones'}
            </span>
          </div>

          <div className="video-title">
            <div className="play-circle">
              <Icon name="play" size={26} filled />
            </div>
            <div>
              <h2>{currentLesson ? currentLesson.title : 'Agrega módulos y lecciones al curso'}</h2>
              <p>
                {currentLesson
                  ? currentLesson.content ||
                    'Reproducción lista · Marca la clase como completada al terminar.'
                  : 'Crea al menos un módulo y una lección en este curso para registrar avance.'}
              </p>
            </div>
          </div>

          <div className="video-controls">
            <span>{currentLesson?.videoUrl ? 'Video enlazado' : 'Lección'}</span>
            <div className="scrubber">
              <span />
            </div>
            <span>{percentage}%</span>
          </div>
        </div>

        <div className="section-title">
          <span>Contenido del curso</span>
          <span>{courseLessons.length} clases</span>
        </div>

        {courseLessons.length === 0 ? (
          <div className="empty-state compact" style={{ marginTop: '12px' }}>
            <div className="empty-icon">
              <Icon name="book" size={22} />
            </div>
            <p className="muted">
              Este curso todavía no tiene lecciones en la base de datos.
            </p>
          </div>
        ) : (
          <div className="lesson-list">
            {courseLessons.map((lesson, index) => {
              const active = lesson.id === currentLesson?.id;
              const done = completedLessonIds.has(lesson.id);
              const cls = ['lesson-row', active ? 'active' : '', done ? 'done' : '']
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={lesson.id}
                  type="button"
                  className={cls}
                  onClick={() => setSelectedLessonId(lesson.id)}
                >
                  <span className="lesson-num">
                    {done ? <Icon name="check" size={16} /> : index + 1}
                  </span>
                  <div className="lesson-info">
                    <strong>{lesson.title}</strong>
                    <div className="muted">{lesson.moduleTitle}</div>
                  </div>
                  <span className={active ? 'pill' : 'pill warm'}>
                    {active ? 'Seleccionada' : done ? 'Vista' : 'Clase'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={handleCompleteLesson} className="form-grid complete-box">
          {userRole !== 'ALUMNO' && (
            <label>
              Alumno (ID)
              <input value={studentId} onChange={(e) => setStudentId(e.target.value)} required />
            </label>
          )}
          <button
            type="submit"
            className="primary block"
            disabled={savingLesson || !currentLesson || !token}
          >
            <Icon name="check" size={16} />
            {savingLesson
              ? 'Guardando avance...'
              : token
                ? 'Marcar lección como completada'
                : 'Inicia sesión para guardar avance'}
          </button>
        </form>
      </article>

      <div className="stack">
        <article className="card">
          <h2>Tu progreso</h2>
          <div className="progress-wrap" style={{ marginTop: '14px' }}>
            <div className="ring" style={{ ['--p' as string]: percentage }}>
              <span>{percentage}%</span>
            </div>
            <div style={{ flex: 1 }}>
              <strong>
                {completedCount} de {totalCount}
              </strong>
              <p className="muted">lecciones completadas</p>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${percentage}%` }} />
              </div>
            </div>
          </div>
        </article>

        <article className="card">
          <h2>Certificados ({certificates.length})</h2>
          {certificates.length === 0 ? (
            <div className="empty-state compact" style={{ marginTop: '12px' }}>
              <div className="empty-icon">
                <Icon name="lock" size={22} />
              </div>
              <p className="muted">Completa el curso para desbloquear tu certificado.</p>
            </div>
          ) : (
            <div className="form-grid" style={{ marginTop: '12px' }}>
              {certificates.map((cert) => (
                <div key={cert.id} className="cert-diploma">
                  <div className="cert-header">
                    <span className="pill gold">
                      <Icon name="shield" size={13} /> Certificado válido
                    </span>
                    <span className="cert-code">{cert.certificateCode}</span>
                  </div>
                  <strong>{cert.courseTitle || 'Curso completado'}</strong>
                  <p className="muted" style={{ marginTop: '4px' }}>
                    Emitido el {new Date(cert.issuedAt).toLocaleDateString()}
                  </p>
                  <div className="cert-seal">
                    <Icon name="award" size={26} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="card">
          <h2>Pagos ({payments.length})</h2>
          {payments.length === 0 ? (
            <div className="empty-state compact" style={{ marginTop: '12px' }}>
              <div className="empty-icon">
                <Icon name="wallet" size={22} />
              </div>
              <p className="muted">Sin pagos registrados aún.</p>
            </div>
          ) : (
            <div className="form-grid" style={{ marginTop: '12px' }}>
              {payments.map((pay) => (
                <div key={pay.id} className="activity-row">
                  <div className="activity-main">
                    <div className="activity-icon">
                      <Icon name="card" size={18} />
                    </div>
                    <strong>
                      {pay.amount} {pay.currency}
                    </strong>
                  </div>
                  <span className={pay.status === 'COMPLETED' ? 'pill' : 'pill warm'}>
                    {pay.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
