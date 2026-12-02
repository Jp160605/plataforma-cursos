import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';
import { Enrollment, LessonType, Quiz } from '../types/platform';

export function InstructorPage() {
  const {
    token,
    userId,
    userRole,
    openAuthModal,
    courseId,
    setCourseId,
    courses,
    payments,
    syncAll,
    setStatusMessage,
  } = usePlatform();

  // Create course form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('499');
  const [courseLoading, setCourseLoading] = useState(false);

  // Managed course content
  const [managedCourseId, setManagedCourseId] = useState(courseId);
  const [moduleTitle, setModuleTitle] = useState('');
  const [selectedModuleId, setSelectedModuleId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] = useState<LessonType>('VIDEO');
  const [lessonContent, setLessonContent] = useState('');
  const [uploadingLessonId, setUploadingLessonId] = useState('');

  // Quizzes & Enrollments for managed course
  const [courseQuizzes, setCourseQuizzes] = useState<Quiz[]>([]);
  const [courseEnrollments, setCourseEnrollments] = useState<Enrollment[]>([]);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizPassingScore, setQuizPassingScore] = useState('70');
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [correctOpt, setCorrectOpt] = useState('a');

  const canManageCourses = userRole === 'INSTRUCTOR' || userRole === 'ADMIN';
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  useEffect(() => {
    if (courses.length === 0) return;
    if (!courses.some((c) => c.id === managedCourseId)) {
      const own = courses.find((c) => c.instructorId === userId);
      setManagedCourseId(own?.id || courses[0].id);
    }
  }, [courses, managedCourseId, userId]);

  const managedCourse = courses.find((c) => c.id === managedCourseId) || null;
  const managedModules = useMemo(
    () =>
      [...(managedCourse?.modules ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [managedCourse],
  );

  useEffect(() => {
    if (managedModules.length === 0) {
      setSelectedModuleId('');
    } else if (!managedModules.some((m) => m.id === selectedModuleId)) {
      setSelectedModuleId(managedModules[0].id);
    }
  }, [managedModules, selectedModuleId]);

  const loadInstructorInsights = useCallback(async () => {
    if (!token || !canManageCourses || !managedCourseId) {
      setCourseEnrollments([]);
      setCourseQuizzes([]);
      return;
    }
    const [enrRes, quizRes] = await Promise.allSettled([
      platformApi.getCourseEnrollments(managedCourseId, token),
      platformApi.getCourseQuizzes(managedCourseId, token),
    ]);
    if (enrRes.status === 'fulfilled') setCourseEnrollments(enrRes.value);
    if (quizRes.status === 'fulfilled') setCourseQuizzes(quizRes.value);
  }, [token, canManageCourses, managedCourseId]);

  useEffect(() => {
    void loadInstructorInsights();
  }, [loadInstructorInsights]);

  if (!token || !canManageCourses) {
    return (
      <article className="card">
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name="lock" size={26} />
          </div>
          <strong>Acceso exclusivo para profesores</strong>
          <p className="muted">
            {token
              ? `Tu cuenta actual tiene rol ${userRole}. Inicia sesión con una cuenta de Profesor para gestionar cursos, videos y ventas.`
              : 'Inicia sesión o crea una cuenta de Profesor desde la barra superior para gestionar tu catálogo.'}
          </p>
          <div className="row-gap">
            <button type="button" className="primary" onClick={() => openAuthModal('login')}>
              Iniciar sesión
            </button>
            <button type="button" onClick={() => openAuthModal('register')}>
              Crear cuenta de Profesor
            </button>
          </div>
        </div>
      </article>
    );
  }

  async function handleCreateCourse(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setStatusMessage('Escribe el nombre del curso.');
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
      setManagedCourseId(created.id);
      setCourseId(created.id);
      setStatusMessage(`Curso publicado correctamente: ${created.title}`);
      await syncAll(undefined, created.id);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo publicar el curso.');
    } finally {
      setCourseLoading(false);
    }
  }

  async function handleAddModule(e: FormEvent) {
    e.preventDefault();
    if (!managedCourse || !moduleTitle.trim()) return;
    try {
      await platformApi.addModule(managedCourse.id, { title: moduleTitle.trim() }, token);
      setModuleTitle('');
      setStatusMessage('Módulo agregado al curso.');
      await syncAll(undefined, managedCourse.id);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo agregar el módulo.');
    }
  }

  async function handleAddLesson(e: FormEvent) {
    e.preventDefault();
    if (!selectedModuleId || !lessonTitle.trim()) return;
    try {
      await platformApi.addLesson(
        selectedModuleId,
        {
          title: lessonTitle.trim(),
          type: lessonType,
          content: lessonContent.trim() || undefined,
        },
        token,
      );
      setLessonTitle('');
      setLessonContent('');
      setStatusMessage('Lección agregada al módulo.');
      await syncAll(undefined, managedCourse?.id);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo agregar la lección.');
    }
  }

  async function handleUploadVideo(lessonId: string, file: File | null) {
    if (!file) return;
    setUploadingLessonId(lessonId);
    try {
      await platformApi.uploadLessonVideo(lessonId, file, token);
      setStatusMessage(`Video "${file.name}" subido a S3 correctamente.`);
      await syncAll(undefined, managedCourse?.id);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error subiendo video a S3.');
    } finally {
      setUploadingLessonId('');
    }
  }

  async function handleCreateQuiz(e: FormEvent) {
    e.preventDefault();
    if (!managedCourse || !quizTitle.trim() || !questionPrompt.trim()) return;

    const options = [
      { id: 'a', text: optA.trim() },
      { id: 'b', text: optB.trim() },
      ...(optC.trim() ? [{ id: 'c', text: optC.trim() }] : []),
    ].filter((o) => o.text.length > 0);

    if (options.length < 2) {
      setStatusMessage('Agrega al menos 2 opciones (A y B) para la pregunta.');
      return;
    }

    try {
      await platformApi.createQuiz(
        {
          courseId: managedCourse.id,
          title: quizTitle.trim(),
          passingScore: Number(quizPassingScore) || 70,
          questions: [
            {
              prompt: questionPrompt.trim(),
              options,
              correctOptionId: options.some((o) => o.id === correctOpt)
                ? correctOpt
                : options[0].id,
              points: 1,
            },
          ],
        },
        token,
      );
      setQuizTitle('');
      setQuestionPrompt('');
      setOptA('');
      setOptB('');
      setOptC('');
      setStatusMessage('Quiz creado correctamente.');
      await loadInstructorInsights();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo crear el quiz.');
    }
  }

  const totalRevenue = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

  return (
    <div className="stack">
      {/* Fila 1: Publicar curso + Alumnos y Ventas */}
      <section className="grid-2">
        <article className="card">
          <div className="card-header">
            <div>
              <h2>Nuevo curso</h2>
              <p className="muted">Publica un curso nuevo en el catálogo.</p>
            </div>
            <span className="pill">
              <Icon name="book" size={13} /> Catálogo
            </span>
          </div>

          <form onSubmit={handleCreateCourse} className="form-grid">
            <label>
              Nombre del curso
              <input
                placeholder="Ej. Taller Práctico de Microservicios"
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
              Precio (MXN)
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <button type="submit" className="primary block" disabled={courseLoading}>
              <Icon name="plus" size={16} />
              {courseLoading ? 'Publicando...' : 'Publicar curso'}
            </button>
          </form>

          <div className="divider" />
          <div className="summary-strip">
            <div>
              <b>{courses.length}</b>
              <span>Cursos</span>
            </div>
            <div>
              <b>{courseEnrollments.length}</b>
              <span>Alumnos (curso)</span>
            </div>
            <div>
              <b>{payments.length}</b>
              <span>Ventas</span>
            </div>
            <div>
              <b>${totalRevenue.toFixed(2)}</b>
              <span>Ingresos</span>
            </div>
          </div>
        </article>

        <article className="card">
          <div className="card-header">
            <div>
              <h2>Alumnos y progreso</h2>
              <p className="muted">
                Inscritos en: {managedCourse?.title || 'selecciona un curso'}
              </p>
            </div>
            <span className="pill">{courseEnrollments.length} alumnos</span>
          </div>

          {courseEnrollments.length === 0 ? (
            <div className="empty-state compact">
              <p className="muted">Aún no hay alumnos inscritos en este curso.</p>
            </div>
          ) : (
            <div className="form-grid">
              {courseEnrollments.map((enr) => (
                <div key={enr.id} className="activity-row">
                  <div style={{ flex: 1 }}>
                    <strong>Alumno {enr.studentId.slice(0, 8)}…</strong>
                    <div className="muted">
                      Inscrito el {new Date(enr.enrolledAt).toLocaleDateString()} ·{' '}
                      {enr.progressPercentage}% completado
                    </div>
                    <div className="progress-track" style={{ marginTop: '6px' }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${enr.progressPercentage}%` }}
                      />
                    </div>
                  </div>
                  <span className={enr.status === 'COMPLETED' ? 'pill' : 'pill warm'}>
                    {enr.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* Fila 2: Módulos/Lecciones/Videos S3 + Quizzes */}
      {courses.length > 0 && (
        <section className="grid-2">
          <article className="card">
            <div className="card-header">
              <div>
                <h2>Módulos, lecciones y videos (S3)</h2>
                <p className="muted">Administra el contenido del curso seleccionado.</p>
              </div>
              <span className="pill">{managedModules.length} módulos</span>
            </div>

            <div className="form-grid">
              <label>
                Curso a administrar
                <select
                  value={managedCourseId}
                  onChange={(e) => {
                    setManagedCourseId(e.target.value);
                    setCourseId(e.target.value);
                  }}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.status || 'PUBLISHED'})
                    </option>
                  ))}
                </select>
              </label>

              {managedCourse && (
                <div className="row-gap">
                  <button
                    type="button"
                    onClick={async () => {
                      const nextStatus =
                        managedCourse.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
                      try {
                        await platformApi.updateCourse(
                          managedCourse.id,
                          { status: nextStatus },
                          token,
                        );
                        setStatusMessage(`Estado del curso actualizado a ${nextStatus}.`);
                        await syncAll(undefined, managedCourse.id);
                      } catch (err) {
                        setStatusMessage(
                          err instanceof Error ? err.message : 'No se pudo actualizar el curso.',
                        );
                      }
                    }}
                  >
                    Cambiar a {managedCourse.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await platformApi.deleteCourse(managedCourse.id, token);
                        setStatusMessage('Curso eliminado correctamente.');
                        await syncAll();
                      } catch (err) {
                        setStatusMessage(
                          err instanceof Error ? err.message : 'No se pudo eliminar el curso.',
                        );
                      }
                    }}
                  >
                    Eliminar curso
                  </button>
                </div>
              )}
            </div>

            <div className="divider" />

            <form onSubmit={handleAddModule} className="form-grid">
              <label>
                Nuevo módulo
                <input
                  placeholder="Ej. Módulo 2: Eventos con RabbitMQ"
                  value={moduleTitle}
                  onChange={(e) => setModuleTitle(e.target.value)}
                  required
                />
              </label>
              <button type="submit" className="primary">
                <Icon name="plus" size={15} /> Agregar módulo
              </button>
            </form>

            {managedModules.length > 0 && (
              <>
                <div className="divider" />
                <form onSubmit={handleAddLesson} className="form-grid">
                  <label>
                    Módulo destino
                    <select
                      value={selectedModuleId}
                      onChange={(e) => setSelectedModuleId(e.target.value)}
                    >
                      {managedModules.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid-2">
                    <label>
                      Título de la lección
                      <input
                        placeholder="Ej. Subida de videos a S3"
                        value={lessonTitle}
                        onChange={(e) => setLessonTitle(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Tipo
                      <select
                        value={lessonType}
                        onChange={(e) => setLessonType(e.target.value as LessonType)}
                      >
                        <option value="VIDEO">VIDEO</option>
                        <option value="TEXT">TEXT</option>
                        <option value="QUIZ">QUIZ</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Contenido / descripción (opcional)
                    <input
                      placeholder="Notas o texto de la clase"
                      value={lessonContent}
                      onChange={(e) => setLessonContent(e.target.value)}
                    />
                  </label>
                  <button type="submit" className="primary">
                    <Icon name="plus" size={15} /> Agregar lección
                  </button>
                </form>

                <div className="divider" />
                <div className="form-grid">
                  {managedModules.map((mod) => (
                    <div
                      key={mod.id}
                      style={{
                        padding: '10px',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                        <strong>{mod.title}</strong>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await platformApi.deleteModule(mod.id, token);
                              setStatusMessage('Módulo eliminado correctamente.');
                              await syncAll(undefined, managedCourse?.id);
                            } catch (err) {
                              setStatusMessage(
                                err instanceof Error ? err.message : 'Error al eliminar módulo.',
                              );
                            }
                          }}
                        >
                          Eliminar
                        </button>
                      </div>
                      <div className="form-grid" style={{ marginTop: '8px', gap: '8px' }}>
                        {(mod.lessons ?? []).map((lesson) => (
                          <div key={lesson.id} className="activity-row">
                            <div className="activity-main">
                              <div>
                                <strong>{lesson.title}</strong>
                                <div className="muted">
                                  {lesson.type || 'VIDEO'}
                                  {lesson.videoKey ? ' · Video en S3' : ''}
                                </div>
                              </div>
                            </div>
                            <div className="row-gap">
                              <label style={{ cursor: 'pointer', fontSize: '0.82rem', margin: 0 }}>
                                <span className="pill">
                                  {uploadingLessonId === lesson.id ? 'Subiendo...' : 'Subir video'}
                                </span>
                                <input
                                  type="file"
                                  accept="video/*"
                                  style={{ display: 'none' }}
                                  onChange={(e) =>
                                    void handleUploadVideo(lesson.id, e.target.files?.[0] ?? null)
                                  }
                                />
                              </label>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await platformApi.deleteLesson(lesson.id, token);
                                    setStatusMessage('Lección eliminada correctamente.');
                                    await syncAll(undefined, managedCourse?.id);
                                  } catch (err) {
                                    setStatusMessage(
                                      err instanceof Error
                                        ? err.message
                                        : 'Error al eliminar lección.',
                                    );
                                  }
                                }}
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </article>

          <article className="card">
            <div className="card-header">
              <div>
                <h2>Evaluaciones (Quizzes)</h2>
                <p className="muted">Crea quizzes con calificación automática para este curso.</p>
              </div>
              <span className="pill">{courseQuizzes.length} quizzes</span>
            </div>

            <form onSubmit={handleCreateQuiz} className="form-grid">
              <div className="grid-2">
                <label>
                  Título del quiz
                  <input
                    placeholder="Ej. Quiz Módulo 1"
                    value={quizTitle}
                    onChange={(e) => setQuizTitle(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Puntaje mínimo (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={quizPassingScore}
                    onChange={(e) => setQuizPassingScore(e.target.value)}
                  />
                </label>
              </div>
              <label>
                Pregunta
                <input
                  placeholder="Ej. ¿Qué broker usamos para eventos entre servicios?"
                  value={questionPrompt}
                  onChange={(e) => setQuestionPrompt(e.target.value)}
                  required
                />
              </label>
              <div className="grid-2">
                <label>
                  Opción A
                  <input value={optA} onChange={(e) => setOptA(e.target.value)} required />
                </label>
                <label>
                  Opción B
                  <input value={optB} onChange={(e) => setOptB(e.target.value)} required />
                </label>
              </div>
              <div className="grid-2">
                <label>
                  Opción C (opcional)
                  <input value={optC} onChange={(e) => setOptC(e.target.value)} />
                </label>
                <label>
                  Respuesta correcta
                  <select value={correctOpt} onChange={(e) => setCorrectOpt(e.target.value)}>
                    <option value="a">Opción A</option>
                    <option value="b">Opción B</option>
                    <option value="c">Opción C</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="primary block">
                <Icon name="plus" size={15} /> Crear quiz
              </button>
            </form>

            <div className="divider" />
            {courseQuizzes.length === 0 ? (
              <p className="muted">Este curso todavía no tiene quizzes.</p>
            ) : (
              <div className="form-grid">
                {courseQuizzes.map((q) => (
                  <div key={q.id} className="activity-row">
                    <div>
                      <strong>{q.title}</strong>
                      <div className="muted">
                        {q.questions.length} pregunta(s) · Mínimo {q.passingScore}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await platformApi.deleteQuiz(q.id, token);
                          setStatusMessage('Quiz eliminado correctamente.');
                          await loadInstructorInsights();
                        } catch (err) {
                          setStatusMessage(
                            err instanceof Error ? err.message : 'Error al eliminar quiz.',
                          );
                        }
                      }}
                    >
                      Eliminar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>
      )}

      {/* Fila 3: Ventas registradas */}
      <article className="card">
        <div className="card-header">
          <div>
            <h2>Ventas registradas</h2>
            <p className="muted">Historial global de pagos de tus cursos.</p>
          </div>
          <span className="pill gold">${totalRevenue.toFixed(2)}</span>
        </div>

        {payments.length === 0 ? (
          <div className="empty-state compact">
            <p className="muted">Sin ventas registradas todavía.</p>
          </div>
        ) : (
          <div className="form-grid">
            {payments.map((pay) => (
              <div key={pay.id} className="activity-row">
                <div>
                  <strong>
                    {courseMap.get(pay.courseId)?.title || `Curso ${pay.courseId.slice(0, 8)}`}
                  </strong>
                  <div className="muted">
                    Alumno {pay.studentId.slice(0, 8)}… · {pay.paymentMethod || 'CARD'} ·{' '}
                    {new Date(pay.createdAt).toLocaleDateString()}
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
