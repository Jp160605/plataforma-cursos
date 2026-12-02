import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';
import { LessonType, Quiz, QuizAttemptResult } from '../types/platform';

interface FlatLesson {
  id: string;
  title: string;
  type?: LessonType;
  content?: string;
  videoUrl?: string;
  videoKey?: string;
  moduleTitle: string;
}

export function StudentPage() {
  const {
    token,
    userId,
    userRole,
    openAuthModal,
    studentId,
    setStudentId,
    courseId,
    setCourseId,
    courses,
    enrollments,
    progress,
    certificates,
    payments,
    syncAll,
    setStatusMessage,
  } = usePlatform();

  const activeCourse = courses.find((c) => c.id === courseId);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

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
          type: lesson.type,
          content: lesson.content,
          videoUrl: lesson.videoUrl,
          videoKey: lesson.videoKey,
          moduleTitle: mod.title,
        })),
    );
  }, [activeCourse]);

  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [savingLesson, setSavingLesson] = useState(false);

  // Quizzes state
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [attemptResult, setAttemptResult] = useState<QuizAttemptResult | null>(null);

  useEffect(() => {
    if (courseLessons.length === 0) {
      setSelectedLessonId('');
      return;
    }
    if (!courseLessons.some((l) => l.id === selectedLessonId)) {
      setSelectedLessonId(courseLessons[0].id);
    }
  }, [courseLessons, selectedLessonId]);

  useEffect(() => {
    let cancelled = false;
    async function loadQuizzes() {
      if (!token || !courseId) {
        setQuizzes([]);
        setSelectedQuizId('');
        return;
      }
      try {
        const data = await platformApi.getCourseQuizzes(courseId, token);
        if (!cancelled) {
          setQuizzes(data);
          setSelectedQuizId((prev) =>
            data.some((q) => q.id === prev) ? prev : (data[0]?.id ?? ''),
          );
          setSelectedAnswers({});
          setAttemptResult(null);
        }
      } catch {
        if (!cancelled) setQuizzes([]);
      }
    }
    void loadQuizzes();
    return () => {
      cancelled = true;
    };
  }, [courseId, token]);

  const currentLesson =
    courseLessons.find((l) => l.id === selectedLessonId) || courseLessons[0] || null;
  const currentVideoUrl = currentLesson
    ? platformApi.resolveLessonVideoUrl(currentLesson)
    : null;
  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) || quizzes[0] || null;

  const completedLessonIds = useMemo(() => {
    const records = progress?.lessons ?? [];
    return new Set(records.filter((r) => r.completed).map((r) => r.lessonId));
  }, [progress]);

  const completedCount =
    courseLessons.length > 0
      ? courseLessons.filter((l) => completedLessonIds.has(l.id)).length
      : (progress?.completedLessons ?? 0);
  const totalCount =
    courseLessons.length > 0
      ? courseLessons.length
      : (progress?.totalLessons ?? progress?.trackedLessons ?? 0);
  const percentage =
    typeof progress?.progressPercentage === 'number' && totalCount > 0
      ? progress.progressPercentage
      : totalCount > 0
        ? Math.min(100, Math.round((completedCount / totalCount) * 100))
        : 0;

  const isEnrolledInActive = Boolean(
    progress?.enrolled || enrollments.some((e) => e.courseId === courseId),
  );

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
      const res = await platformApi.markLessonCompleted(
        {
          studentId: userRole === 'ALUMNO' ? undefined : effectiveStudentId,
          courseId: courseId.trim(),
          lessonId: currentLesson.id,
          completed: true,
        },
        token,
      );
      setStatusMessage(
        res.courseCompleted
          ? '¡Curso completado al 100%! Generando tu certificado PDF automáticamente...'
          : `Lección completada: ${currentLesson.title}`,
      );
      await syncAll(effectiveStudentId, courseId.trim());
      if (res.courseCompleted) {
        setTimeout(() => {
          void syncAll(effectiveStudentId, courseId.trim());
        }, 1200);
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo guardar el avance.');
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleSubmitQuiz(e: FormEvent) {
    e.preventDefault();
    if (!token || !activeQuiz) return;

    const answers = activeQuiz.questions
      .filter((q) => selectedAnswers[q.id])
      .map((q) => ({
        questionId: q.id,
        selectedOptionId: selectedAnswers[q.id],
      }));

    if (answers.length === 0) {
      setStatusMessage('Selecciona al menos una respuesta antes de enviar el quiz.');
      return;
    }

    setSubmittingQuiz(true);
    try {
      const res = await platformApi.submitQuizAttempt(activeQuiz.id, answers, token);
      setAttemptResult(res);
      setStatusMessage(
        res.passed
          ? `¡Quiz aprobado con ${res.score}% (${res.earnedPoints}/${res.totalPoints} pts)!`
          : `Quiz calificado: ${res.score}% (mínimo ${res.passingScore ?? activeQuiz.passingScore}%).`,
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo calificar el quiz.');
    } finally {
      setSubmittingQuiz(false);
    }
  }

  return (
    <section className="grid-main-side">
      <div className="stack">
        {/* Mis cursos inscritos */}
        {token && (
          <article className="card">
            <div className="card-header">
              <div>
                <h2>Mis cursos inscritos</h2>
                <p className="muted">
                  Cursos desbloqueados automáticamente al confirmar tu pago.
                </p>
              </div>
              <span className="pill">{enrollments.length} inscritos</span>
            </div>

            {enrollments.length === 0 ? (
              <div className="empty-state compact">
                <p className="muted">
                  Aún no estás inscrito en ningún curso.{' '}
                  <Link to="/">Compra o inscríbete en el catálogo</Link>.
                </p>
              </div>
            ) : (
              <div className="lesson-list">
                {enrollments.map((enr) => {
                  const c = courseMap.get(enr.courseId);
                  const active = enr.courseId === courseId;
                  return (
                    <button
                      key={enr.id}
                      type="button"
                      className={`lesson-row ${active ? 'active' : ''} ${
                        enr.status === 'COMPLETED' ? 'done' : ''
                      }`}
                      onClick={() => {
                        setCourseId(enr.courseId);
                        void syncAll(undefined, enr.courseId);
                      }}
                    >
                      <span className="lesson-num">{enr.progressPercentage}%</span>
                      <div className="lesson-info">
                        <strong>{c?.title || `Curso ${enr.courseId.slice(0, 8)}`}</strong>
                        <div className="muted">
                          Estado: {enr.status === 'COMPLETED' ? 'Completado' : 'En progreso'}
                        </div>
                      </div>
                      <span className={active ? 'pill' : 'pill warm'}>
                        {active ? 'Abierto' : 'Abrir'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        )}

        {/* Reproductor y contenido de lecciones */}
        <article className="card">
          <div className="video-stage">
            <div className="row-gap" style={{ justifyContent: 'space-between' }}>
              <span className="pill">{activeCourse?.title || 'Sin curso seleccionado'}</span>
              <span className="pill warm">
                <Icon name="clock" size={13} />{' '}
                {currentLesson
                  ? `${currentLesson.moduleTitle} · ${currentLesson.type || 'VIDEO'}`
                  : 'Sin lecciones'}
              </span>
            </div>

            {currentVideoUrl ? (
              <div style={{ margin: '12px 0' }}>
                <video
                  key={currentVideoUrl}
                  controls
                  src={currentVideoUrl}
                  style={{
                    width: '100%',
                    maxHeight: '380px',
                    borderRadius: '12px',
                    backgroundColor: '#000',
                  }}
                >
                  Tu navegador no soporta la reproducción de video HTML5.
                </video>
                <h2 style={{ marginTop: '10px' }}>{currentLesson?.title}</h2>
                {currentLesson?.content && <p>{currentLesson.content}</p>}
              </div>
            ) : (
              <div className="video-title">
                <div className="play-circle">
                  <Icon name={currentLesson?.type === 'TEXT' ? 'book' : 'play'} size={26} filled />
                </div>
                <div>
                  <h2>
                    {currentLesson
                      ? currentLesson.title
                      : 'Agrega módulos y lecciones al curso'}
                  </h2>
                  <p>
                    {currentLesson
                      ? currentLesson.content ||
                        'Esta lección aún no tiene archivo de video subido en S3.'
                      : 'Crea al menos un módulo y una lección desde el Panel Profesor.'}
                  </p>
                </div>
              </div>
            )}

            <div className="video-controls">
              <span>{currentVideoUrl ? 'Streaming S3 / Video' : currentLesson?.type || 'Clase'}</span>
              <div className="scrubber">
                <span style={{ width: `${percentage}%` }} />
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
                      <div className="muted">
                        {lesson.moduleTitle} · {lesson.type || 'VIDEO'}
                      </div>
                    </div>
                    <span className={active ? 'pill' : 'pill warm'}>
                      {active ? 'Abierta' : done ? 'Vista' : lesson.type || 'Clase'}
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
            {token && !isEnrolledInActive && (
              <p className="muted">
                Nota: debes estar inscrito en este curso (paga en{' '}
                <Link to="/">Cursos y Pagos</Link>) para poder registrar avance.
              </p>
            )}
            {token ? (
              <button
                type="submit"
                className="primary block"
                disabled={savingLesson || !currentLesson}
              >
                <Icon name="check" size={16} />
                {savingLesson ? 'Guardando avance...' : 'Marcar lección como completada'}
              </button>
            ) : (
              <button
                type="button"
                className="primary block"
                onClick={() => openAuthModal('login')}
              >
                <Icon name="user" size={16} />
                Iniciar sesión para guardar avance
              </button>
            )}
          </form>
        </article>

        {/* Evaluaciones / Quizzes */}
        <article className="card">
          <div className="card-header">
            <div>
              <h2>Evaluaciones del curso (Quizzes)</h2>
              <p className="muted">Responde y obtén tu calificación automática al instante.</p>
            </div>
            <span className="pill">{quizzes.length} quizzes</span>
          </div>

          {!token ? (
            <p className="muted">Inicia sesión para acceder a las evaluaciones del curso.</p>
          ) : quizzes.length === 0 ? (
            <div className="empty-state compact">
              <p className="muted">Este curso aún no tiene quizzes publicados.</p>
            </div>
          ) : (
            <div className="form-grid">
              {quizzes.length > 1 && (
                <label>
                  Seleccionar quiz
                  <select
                    value={activeQuiz?.id || ''}
                    onChange={(e) => {
                      setSelectedQuizId(e.target.value);
                      setSelectedAnswers({});
                      setAttemptResult(null);
                    }}
                  >
                    {quizzes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title} (mín. {q.passingScore}%)
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {activeQuiz && (
                <form onSubmit={handleSubmitQuiz} className="form-grid">
                  <div>
                    <strong>{activeQuiz.title}</strong>
                    {activeQuiz.description && <p className="muted">{activeQuiz.description}</p>}
                    <p className="muted">
                      Calificación mínima para aprobar: {activeQuiz.passingScore}%
                    </p>
                  </div>

                  {activeQuiz.questions.map((question, qIdx) => (
                    <div
                      key={question.id}
                      style={{
                        padding: '12px',
                        borderRadius: '10px',
                        border: '1px solid var(--border, rgba(128,128,128,0.25))',
                      }}
                    >
                      <strong>
                        {qIdx + 1}. {question.prompt} ({question.points} pt)
                      </strong>
                      <div className="form-grid" style={{ marginTop: '8px', gap: '6px' }}>
                        {question.options.map((opt) => (
                          <label
                            key={opt.id}
                            style={{
                              display: 'flex',
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: '8px',
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="radio"
                              name={`q-${question.id}`}
                              value={opt.id}
                              checked={selectedAnswers[question.id] === opt.id}
                              onChange={() =>
                                setSelectedAnswers((prev) => ({
                                  ...prev,
                                  [question.id]: opt.id,
                                }))
                              }
                              style={{ width: 'auto' }}
                            />
                            <span>
                              {opt.id.toUpperCase()}) {opt.text}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}

                  <button type="submit" className="primary block" disabled={submittingQuiz}>
                    {submittingQuiz ? 'Calificando...' : 'Enviar respuestas'}
                  </button>
                </form>
              )}

              {attemptResult && (
                <div className="cert-diploma" style={{ marginTop: '8px' }}>
                  <div className="cert-header">
                    <span className={attemptResult.passed ? 'pill' : 'pill warm'}>
                      {attemptResult.passed ? 'APROBADO' : 'NO APROBADO'}
                    </span>
                    <span className="cert-code">
                      {attemptResult.score}% ({attemptResult.earnedPoints}/
                      {attemptResult.totalPoints} pts)
                    </span>
                  </div>
                  <p className="muted">
                    Respuestas correctas:{' '}
                    {attemptResult.answers.filter((a) => a.isCorrect).length} de{' '}
                    {attemptResult.answers.length}
                  </p>
                </div>
              )}
            </div>
          )}
        </article>
      </div>

      {/* Columna derecha: Progreso, Certificados con PDF y Pagos */}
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
              <p className="muted">
                Completa el 100% de las lecciones para emitir automáticamente tu diploma PDF.
              </p>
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
                  <div style={{ marginTop: '10px' }}>
                    <a
                      className="btn-link primary"
                      href={platformApi.getCertificatePdfUrl(cert.certificateCode)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Icon name="award" size={15} /> Descargar PDF
                    </a>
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
