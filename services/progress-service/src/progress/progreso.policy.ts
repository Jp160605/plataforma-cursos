import { ForbiddenException, Injectable } from '@nestjs/common';
import { Enrollment, EnrollmentStatus } from './entities/enrollment.entity';

@Injectable()
export class ProgresoPolicy {
  ensureCanTrackProgress(enrollment: Enrollment | null): asserts enrollment is Enrollment {
    if (!enrollment) {
      throw new ForbiddenException(
        'El alumno debe estar inscrito en el curso antes de registrar avance',
      );
    }
    if (enrollment.status === EnrollmentStatus.CANCELLED) {
      throw new ForbiddenException('La inscripción del alumno fue cancelada');
    }
  }

  calculatePercentage(completedLessons: number, totalLessons: number): number {
    if (totalLessons <= 0) {
      return 0;
    }
    const raw = Math.round((completedLessons / totalLessons) * 100);
    return Math.max(0, Math.min(100, raw));
  }

  isCourseCompleted(completedLessons: number, totalLessons: number): boolean {
    return totalLessons > 0 && completedLessons >= totalLessons;
  }

  resolveStatus(
    currentStatus: EnrollmentStatus,
    completedLessons: number,
    totalLessons: number,
  ): EnrollmentStatus {
    if (currentStatus === EnrollmentStatus.CANCELLED) {
      return EnrollmentStatus.CANCELLED;
    }
    return this.isCourseCompleted(completedLessons, totalLessons)
      ? EnrollmentStatus.COMPLETED
      : EnrollmentStatus.ACTIVE;
  }
}
