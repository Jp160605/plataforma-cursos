import { ForbiddenException } from '@nestjs/common';
import { Enrollment, EnrollmentStatus } from './entities/enrollment.entity';
import { ProgresoPolicy } from './progreso.policy';

describe('ProgresoPolicy', () => {
  const policy = new ProgresoPolicy();

  it('blocks tracking when student has no enrollment', () => {
    expect(() => policy.ensureCanTrackProgress(null)).toThrow(ForbiddenException);
  });

  it('blocks tracking when enrollment is CANCELLED', () => {
    const cancelled = { status: EnrollmentStatus.CANCELLED } as Enrollment;
    expect(() => policy.ensureCanTrackProgress(cancelled)).toThrow(ForbiddenException);
  });

  it('allows tracking for ACTIVE or COMPLETED enrollment', () => {
    expect(() =>
      policy.ensureCanTrackProgress({ status: EnrollmentStatus.ACTIVE } as Enrollment),
    ).not.toThrow();
    expect(() =>
      policy.ensureCanTrackProgress({ status: EnrollmentStatus.COMPLETED } as Enrollment),
    ).not.toThrow();
  });

  it('calculates progress percentage accurately and clamps to 0..100', () => {
    expect(policy.calculatePercentage(0, 0)).toBe(0);
    expect(policy.calculatePercentage(1, 2)).toBe(50);
    expect(policy.calculatePercentage(2, 3)).toBe(67);
    expect(policy.calculatePercentage(5, 4)).toBe(100);
  });

  it('marks course completed only when totalLessons > 0 and all completed', () => {
    expect(policy.isCourseCompleted(0, 0)).toBe(false);
    expect(policy.isCourseCompleted(1, 2)).toBe(false);
    expect(policy.isCourseCompleted(2, 2)).toBe(true);
    expect(policy.resolveStatus(EnrollmentStatus.ACTIVE, 2, 2)).toBe(
      EnrollmentStatus.COMPLETED,
    );
  });
});
