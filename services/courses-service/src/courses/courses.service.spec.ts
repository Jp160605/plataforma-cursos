import { ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { UserRole } from '../auth/auth.types';
import { S3Service } from '../storage/s3.service';
import { CoursesService } from './courses.service';
import { Course, CourseStatus } from './entities/course.entity';
import { Lesson } from './entities/lesson.entity';
import { Module } from './entities/module.entity';

describe('CoursesService', () => {
  let service: CoursesService;
  let coursesRepo: Record<string, jest.Mock>;
  let modulesRepo: Record<string, jest.Mock>;
  let lessonsRepo: Record<string, jest.Mock>;
  let s3Service: Record<string, jest.Mock>;

  beforeEach(() => {
    coursesRepo = {
      create: jest.fn((data) => ({ id: 'course-1', ...data })),
      save: jest.fn(async (course) => course),
      find: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn(),
    };
    modulesRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), remove: jest.fn() };
    lessonsRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), remove: jest.fn() };
    s3Service = { uploadBuffer: jest.fn(), getObjectStream: jest.fn() };

    service = new CoursesService(
      coursesRepo as unknown as Repository<Course>,
      modulesRepo as unknown as Repository<Module>,
      lessonsRepo as unknown as Repository<Lesson>,
      s3Service as unknown as S3Service,
    );
  });

  it('assigns authenticated INSTRUCTOR userId as course owner', async () => {
    const course = await service.createCourse(
      { title: 'NestJS Avanzado', price: 399, instructorId: 'someone-else' },
      { userId: 'inst-1', email: 'inst@test.com', role: UserRole.INSTRUCTOR },
    );

    expect(course.instructorId).toBe('inst-1');
    expect(course.price).toBe(399);
    expect(course.status).toBe(CourseStatus.DRAFT);
  });

  it('blocks an instructor from editing another instructor course', async () => {
    coursesRepo.findOne.mockResolvedValue({
      id: 'course-1',
      title: 'Curso Ajeno',
      instructorId: 'inst-owner',
      modules: [],
    });

    await expect(
      service.updateCourse(
        'course-1',
        { title: 'Hackeado' },
        { userId: 'inst-other', email: 'other@test.com', role: UserRole.INSTRUCTOR },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('computes totalLessons and lessonIds in getCourseSummary', async () => {
    coursesRepo.findOne.mockResolvedValue({
      id: 'course-1',
      title: 'Curso Demo',
      instructorId: 'inst-1',
      status: CourseStatus.PUBLISHED,
      modules: [
        { id: 'm1', lessons: [{ id: 'l1' }, { id: 'l2' }] },
        { id: 'm2', lessons: [{ id: 'l3' }] },
      ],
    });

    const summary = await service.getCourseSummary('course-1');

    expect(summary.totalModules).toBe(2);
    expect(summary.totalLessons).toBe(3);
    expect(summary.lessonIds).toEqual(['l1', 'l2', 'l3']);
  });
});
