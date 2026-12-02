import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { AuthenticatedRequest, UserRole } from '../auth/auth.types';
import { AssessmentsService } from './assessments.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateQuizDto, UpdateQuizDto } from './dto/create-quiz.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';

@Controller('assessments')
@UseGuards(JwtAuthGuard)
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Post('quizzes')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  createQuiz(@Body() dto: CreateQuizDto) {
    return this.assessmentsService.createQuiz(dto);
  }

  @Patch('quizzes/:quizId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  updateQuiz(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Body() dto: UpdateQuizDto,
  ) {
    return this.assessmentsService.updateQuiz(quizId, dto);
  }

  @Delete('quizzes/:quizId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  removeQuiz(@Param('quizId', ParseUUIDPipe) quizId: string) {
    return this.assessmentsService.removeQuiz(quizId);
  }

  @Post('quizzes/:quizId/questions')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  addQuestion(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.assessmentsService.addQuestion(quizId, dto);
  }

  @Get('courses/:courseId/quizzes')
  listCourseQuizzes(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.assessmentsService.findQuizzesByCourse(courseId, req.user.role);
  }

  @Get('quizzes/:quizId')
  getQuiz(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.assessmentsService.findQuizById(quizId, req.user.role);
  }

  @Post('quizzes/:quizId/attempts')
  submitAttempt(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Body() dto: SubmitAttemptDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const studentId =
      req.user.role === UserRole.ALUMNO
        ? req.user.userId
        : (dto.studentId ?? req.user.userId);

    return this.assessmentsService.submitAttempt(quizId, studentId, dto);
  }

  @Get('quizzes/:quizId/attempts/me')
  myAttempts(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.assessmentsService.findStudentAttempts(quizId, req.user.userId);
  }

  @Get('courses/:courseId/attempts')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  courseAttempts(@Param('courseId', ParseUUIDPipe) courseId: string) {
    return this.assessmentsService.findCourseAttempts(courseId);
  }
}
