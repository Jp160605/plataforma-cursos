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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { AuthenticatedRequest, UserRole } from '../auth/auth.types';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { CreateModuleDto } from './dto/create-module.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { UpdateModuleDto } from './dto/update-module.dto';

@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  create(@Body() dto: CreateCourseDto, @Req() req: AuthenticatedRequest) {
    return this.coursesService.createCourse(dto, req.user);
  }

  @Get()
  findAll() {
    return this.coursesService.findAllCourses();
  }

  @Get(':id/summary')
  getSummary(@Param('id', ParseUUIDPipe) id: string) {
    return this.coursesService.getCourseSummary(id);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.coursesService.findCourseById(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.updateCourse(id, dto, req.user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.removeCourse(id, req.user);
  }

  @Post(':id/modules')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  addModule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateModuleDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.addModule(id, dto, req.user);
  }

  @Patch('modules/:moduleId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  updateModule(
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body() dto: UpdateModuleDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.updateModule(moduleId, dto, req.user);
  }

  @Delete('modules/:moduleId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  removeModule(
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.removeModule(moduleId, req.user);
  }

  @Post('modules/:moduleId/lessons')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  addLesson(
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body() dto: CreateLessonDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.addLesson(moduleId, dto, req.user);
  }

  @Patch('lessons/:lessonId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  updateLesson(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: UpdateLessonDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.updateLesson(lessonId, dto, req.user);
  }

  @Delete('lessons/:lessonId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  removeLesson(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.removeLesson(lessonId, req.user);
  }

  @Post('lessons/:lessonId/video')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 200 * 1024 * 1024 },
    }),
  )
  uploadLessonVideo(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.coursesService.uploadLessonVideo(lessonId, file, req.user);
  }

  @Get('lessons/:lessonId/video')
  async streamLessonVideo(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Res() res: Response,
  ) {
    const { stream, contentType, contentLength } =
      await this.coursesService.getLessonVideoStream(lessonId);
    res.set({
      'Content-Type': contentType,
      ...(contentLength !== undefined ? { 'Content-Length': String(contentLength) } : {}),
      'Accept-Ranges': 'bytes',
    });
    stream.pipe(res);
  }
}