import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { AuthenticatedRequest, UserRole } from '../auth/auth.types';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { UpsertLessonProgressDto } from './dto/upsert-lesson-progress.dto';
import { ProgressService } from './progress.service';

@Controller('progress')
@UseGuards(JwtAuthGuard)
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Post('enrollments')
  enroll(
    @Body() dto: CreateEnrollmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const studentId =
      req.user.role === UserRole.ALUMNO
        ? req.user.userId
        : (dto.studentId ?? req.user.userId);

    return this.progressService.enrollStudent({ ...dto, studentId });
  }

  @Get('enrollments/me')
  getMyEnrollments(@Req() req: AuthenticatedRequest) {
    return this.progressService.getEnrollmentsByStudent(req.user.userId);
  }

  @Get('enrollments/students/:studentId')
  getStudentEnrollments(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (req.user.role === UserRole.ALUMNO && studentId !== req.user.userId) {
      throw new ForbiddenException('Solo puedes consultar tus propias inscripciones');
    }
    return this.progressService.getEnrollmentsByStudent(studentId);
  }

  @Get('enrollments/courses/:courseId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  getCourseEnrollments(@Param('courseId', ParseUUIDPipe) courseId: string) {
    return this.progressService.getEnrollmentsByCourse(courseId);
  }

  @Post('lessons')
  upsertLesson(
    @Body() dto: UpsertLessonProgressDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const studentId =
      req.user.role === UserRole.ALUMNO
        ? req.user.userId
        : (dto.studentId ?? req.user.userId);

    return this.progressService.markLessonProgress({ ...dto, studentId });
  }

  @Get('me/courses/:courseId')
  getMyCourseProgress(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.progressService.getStudentCourseProgress(req.user.userId, courseId);
  }

  @Get('students/:studentId/courses/:courseId')
  getCourseProgress(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (req.user.role === UserRole.ALUMNO && studentId !== req.user.userId) {
      throw new ForbiddenException('Solo puedes consultar tu propio progreso');
    }
    return this.progressService.getStudentCourseProgress(studentId, courseId);
  }
}
