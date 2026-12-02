import { ConfigService } from '@nestjs/config';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';
import { EventsService } from '../src/events/events.service';
import { Enrollment, EnrollmentStatus } from '../src/progress/entities/enrollment.entity';
import { LessonProgress } from '../src/progress/entities/lesson-progress.entity';
import { ProgresoPolicy } from '../src/progress/progreso.policy';
import { ProgressService } from '../src/progress/progress.service';

describe('ProgressService Integration (Testcontainers PostgreSQL)', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;
  let service: ProgressService;
  const eventsMock = {
    subscribe: jest.fn(),
    publish: jest.fn().mockResolvedValue(true),
  } as unknown as EventsService;

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:16-alpine').start();
    dataSource = new DataSource({
      type: 'postgres',
      host: container.getHost(),
      port: container.getPort(),
      username: container.getUsername(),
      password: container.getPassword(),
      database: container.getDatabase(),
      entities: [Enrollment, LessonProgress],
      synchronize: true,
    });
    await dataSource.initialize();

    const configMock = {
      get: jest.fn((_, def) => def),
    } as unknown as ConfigService;

    service = new ProgressService(
      dataSource.getRepository(LessonProgress),
      dataSource.getRepository(Enrollment),
      new ProgresoPolicy(),
      configMock,
      eventsMock,
    );
  }, 60000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
    if (container) await container.stop();
  });

  it('persists enrollment, tracks 50% -> 100% progress and publishes curso.completado', async () => {
    const studentId = '11111111-1111-4111-8111-111111111111';
    const courseId = '22222222-2222-4222-8222-222222222222';
    const lesson1 = '33333333-3333-4333-8333-333333333331';
    const lesson2 = '33333333-3333-4333-8333-333333333332';

    const enr = await service.enrollStudent({ studentId, courseId, totalLessons: 2 });
    expect(enr.status).toBe(EnrollmentStatus.ACTIVE);
    expect(enr.totalLessons).toBe(2);

    const step1 = await service.markLessonProgress({
      studentId,
      courseId,
      lessonId: lesson1,
      completed: true,
    });
    expect(step1.progressPercentage).toBe(50);
    expect(step1.courseCompleted).toBe(false);

    const step2 = await service.markLessonProgress({
      studentId,
      courseId,
      lessonId: lesson2,
      completed: true,
    });
    expect(step2.progressPercentage).toBe(100);
    expect(step2.courseCompleted).toBe(true);
    expect(step2.enrollment.status).toBe(EnrollmentStatus.COMPLETED);
    expect(eventsMock.publish).toHaveBeenCalledWith(
      'curso.completado',
      expect.objectContaining({ studentId, courseId, progressPercentage: 100 }),
    );
  });
});
