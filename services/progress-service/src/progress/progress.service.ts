import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventsService } from '../events/events.service';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { UpsertLessonProgressDto } from './dto/upsert-lesson-progress.dto';
import { Enrollment, EnrollmentStatus } from './entities/enrollment.entity';
import { LessonProgress } from './entities/lesson-progress.entity';
import { ProgresoPolicy } from './progreso.policy';

interface CourseSummaryResponse {
  totalLessons?: number;
}

@Injectable()
export class ProgressService implements OnModuleInit {
  private readonly logger = new Logger(ProgressService.name);

  constructor(
    @InjectRepository(LessonProgress)
    private readonly progressRepo: Repository<LessonProgress>,
    @InjectRepository(Enrollment)
    private readonly enrollmentsRepo: Repository<Enrollment>,
    private readonly policy: ProgresoPolicy,
    private readonly configService: ConfigService,
    private readonly eventsService: EventsService,
  ) {}

  async onModuleInit() {
    await this.eventsService.subscribe(
      'progress.inscripcion.creada',
      'inscripcion.creada',
      async (payload) => {
        const studentId =
          typeof payload.studentId === 'string' ? payload.studentId : '';
        const courseId =
          typeof payload.courseId === 'string' ? payload.courseId : '';
        if (!studentId || !courseId) return;
        this.logger.log(
          `Creando inscripción automática vía RabbitMQ: student=${studentId} course=${courseId}`,
        );
        await this.enrollStudent({ studentId, courseId });
      },
    );
  }

  private async fetchCourseTotalLessons(courseId: string): Promise<number | null> {
    const baseUrl = this.configService.get<string>(
      'COURSES_SERVICE_URL',
      'http://localhost:3002',
    );
    try {
      const res = await fetch(`${baseUrl}/courses/${courseId}/summary`);
      if (!res.ok) return null;
      const data = (await res.json()) as CourseSummaryResponse;
      return typeof data.totalLessons === 'number' ? data.totalLessons : null;
    } catch (err) {
      this.logger.warn(
        `No se pudo consultar totalLessons de courses-service para ${courseId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return null;
    }
  }

  async enrollStudent(dto: CreateEnrollmentDto & { studentId: string }) {
    const remoteTotal = await this.fetchCourseTotalLessons(dto.courseId);
    const totalLessons = dto.totalLessons ?? remoteTotal ?? 0;

    let enrollment = await this.enrollmentsRepo.findOne({
      where: { studentId: dto.studentId, courseId: dto.courseId },
    });

    if (!enrollment) {
      enrollment = this.enrollmentsRepo.create({
        studentId: dto.studentId,
        courseId: dto.courseId,
        status: EnrollmentStatus.ACTIVE,
        totalLessons,
        progressPercentage: 0,
      });
    } else {
      if (enrollment.status === EnrollmentStatus.CANCELLED) {
        enrollment.status = EnrollmentStatus.ACTIVE;
      }
      if (totalLessons > 0) {
        enrollment.totalLessons = totalLessons;
      }
    }

    return this.enrollmentsRepo.save(enrollment);
  }

  async getEnrollmentsByStudent(studentId: string) {
    return this.enrollmentsRepo.find({
      where: { studentId },
      order: { enrolledAt: 'DESC' },
    });
  }

  async getEnrollmentsByCourse(courseId: string) {
    return this.enrollmentsRepo.find({
      where: { courseId },
      order: { enrolledAt: 'DESC' },
    });
  }

  async markLessonProgress(dto: UpsertLessonProgressDto & { studentId: string }) {
    const enrollment = await this.enrollmentsRepo.findOne({
      where: { studentId: dto.studentId, courseId: dto.courseId },
    });
    this.policy.ensureCanTrackProgress(enrollment);

    const completed = dto.completed ?? true;
    let record = await this.progressRepo.findOne({
      where: {
        studentId: dto.studentId,
        lessonId: dto.lessonId,
      },
    });

    if (!record) {
      record = this.progressRepo.create({
        studentId: dto.studentId,
        courseId: dto.courseId,
        lessonId: dto.lessonId,
        completed,
        completedAt: completed ? new Date() : undefined,
      });
    } else {
      record.courseId = dto.courseId;
      record.completed = completed;
      record.completedAt = completed ? (record.completedAt ?? new Date()) : undefined;
    }

    const savedRecord = await this.progressRepo.save(record);

    const records = await this.progressRepo.find({
      where: { studentId: dto.studentId, courseId: dto.courseId },
    });
    const completedLessons = records.filter((r) => r.completed).length;

    const remoteTotal = await this.fetchCourseTotalLessons(dto.courseId);
    const totalLessons =
      remoteTotal !== null && remoteTotal > 0
        ? remoteTotal
        : Math.max(enrollment.totalLessons, records.length);

    enrollment.totalLessons = totalLessons;
    enrollment.progressPercentage = this.policy.calculatePercentage(
      completedLessons,
      totalLessons,
    );
    const wasCompleted = enrollment.status === EnrollmentStatus.COMPLETED;
    const nextStatus = this.policy.resolveStatus(
      enrollment.status,
      completedLessons,
      totalLessons,
    );
    enrollment.status = nextStatus;
    enrollment.completedAt =
      nextStatus === EnrollmentStatus.COMPLETED
        ? (enrollment.completedAt ?? new Date())
        : undefined;

    await this.enrollmentsRepo.save(enrollment);

    if (nextStatus === EnrollmentStatus.COMPLETED && !wasCompleted) {
      await this.eventsService.publish('curso.completado', {
        studentId: dto.studentId,
        courseId: dto.courseId,
        completedLessons,
        totalLessons,
        progressPercentage: enrollment.progressPercentage,
        completedAt: enrollment.completedAt?.toISOString(),
      });
    }

    return {
      lessonProgress: savedRecord,
      enrollment,
      completedLessons,
      totalLessons,
      progressPercentage: enrollment.progressPercentage,
      courseCompleted: nextStatus === EnrollmentStatus.COMPLETED,
    };
  }

  async getStudentCourseProgress(studentId: string, courseId: string) {
    const [records, enrollment, remoteTotal] = await Promise.all([
      this.progressRepo.find({
        where: { studentId, courseId },
        order: { updatedAt: 'DESC' },
      }),
      this.enrollmentsRepo.findOne({ where: { studentId, courseId } }),
      this.fetchCourseTotalLessons(courseId),
    ]);

    const completedLessons = records.filter((r) => r.completed).length;
    const totalLessons =
      remoteTotal !== null && remoteTotal > 0
        ? remoteTotal
        : (enrollment?.totalLessons ?? records.length);
    const progressPercentage = this.policy.calculatePercentage(
      completedLessons,
      totalLessons,
    );

    return {
      studentId,
      courseId,
      enrolled: Boolean(enrollment && enrollment.status !== EnrollmentStatus.CANCELLED),
      enrollmentStatus: enrollment?.status ?? null,
      completedLessons,
      totalLessons,
      trackedLessons: records.length,
      progressPercentage,
      completedAt: enrollment?.completedAt ?? null,
      lessons: records,
    };
  }
}
