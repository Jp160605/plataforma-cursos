import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser, UserRole } from '../auth/auth.types';
import { S3Service } from '../storage/s3.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { CreateModuleDto } from './dto/create-module.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { UpdateModuleDto } from './dto/update-module.dto';
import { Course, CourseStatus } from './entities/course.entity';
import { Lesson, LessonType } from './entities/lesson.entity';
import { Module } from './entities/module.entity';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly coursesRepo: Repository<Course>,
    @InjectRepository(Module)
    private readonly modulesRepo: Repository<Module>,
    @InjectRepository(Lesson)
    private readonly lessonsRepo: Repository<Lesson>,
    private readonly s3Service: S3Service,
  ) {}

  private ensureOwnership(instructorId: string, user: AuthenticatedUser) {
    if (user.role !== UserRole.ADMIN && instructorId !== user.userId) {
      throw new ForbiddenException('Solo el instructor dueño del curso puede modificarlo');
    }
  }

  async createCourse(dto: CreateCourseDto, user: AuthenticatedUser) {
    const instructorId =
      user.role === UserRole.ADMIN ? (dto.instructorId ?? user.userId) : user.userId;

    const course = this.coursesRepo.create({
      title: dto.title.trim(),
      description: dto.description?.trim(),
      price: dto.price ?? 0,
      instructorId,
      status: dto.status ?? CourseStatus.DRAFT,
    });
    return this.coursesRepo.save(course);
  }

  async findAllCourses() {
    return this.coursesRepo.find({
      relations: ['modules', 'modules.lessons'],
      order: { createdAt: 'DESC' },
    });
  }

  async findCourseById(id: string) {
    const course = await this.coursesRepo.findOne({
      where: { id },
      relations: ['modules', 'modules.lessons'],
    });
    if (!course) {
      throw new NotFoundException('Curso no encontrado');
    }
    return course;
  }

  async getCourseSummary(id: string) {
    const course = await this.findCourseById(id);
    const lessonIds = (course.modules ?? []).flatMap((m) =>
      (m.lessons ?? []).map((l) => l.id),
    );
    return {
      courseId: course.id,
      title: course.title,
      instructorId: course.instructorId,
      status: course.status,
      totalModules: course.modules?.length ?? 0,
      totalLessons: lessonIds.length,
      lessonIds,
    };
  }

  async updateCourse(id: string, dto: UpdateCourseDto, user: AuthenticatedUser) {
    const course = await this.findCourseById(id);
    this.ensureOwnership(course.instructorId, user);

    if (dto.title !== undefined) course.title = dto.title.trim();
    if (dto.description !== undefined) course.description = dto.description.trim();
    if (dto.price !== undefined) course.price = dto.price;
    if (dto.status !== undefined) course.status = dto.status;

    return this.coursesRepo.save(course);
  }

  async removeCourse(id: string, user: AuthenticatedUser) {
    const course = await this.findCourseById(id);
    this.ensureOwnership(course.instructorId, user);
    await this.coursesRepo.remove(course);
    return { deleted: true, id };
  }

  async addModule(courseId: string, dto: CreateModuleDto, user: AuthenticatedUser) {
    const course = await this.findCourseById(courseId);
    this.ensureOwnership(course.instructorId, user);
    const mod = this.modulesRepo.create({
      title: dto.title.trim(),
      order: dto.order ?? (course.modules?.length ?? 0) + 1,
      course,
    });
    return this.modulesRepo.save(mod);
  }

  async updateModule(moduleId: string, dto: UpdateModuleDto, user: AuthenticatedUser) {
    const mod = await this.modulesRepo.findOne({
      where: { id: moduleId },
      relations: ['course'],
    });
    if (!mod) {
      throw new NotFoundException('Módulo no encontrado');
    }
    this.ensureOwnership(mod.course.instructorId, user);

    if (dto.title !== undefined) mod.title = dto.title.trim();
    if (dto.order !== undefined) mod.order = dto.order;

    return this.modulesRepo.save(mod);
  }

  async removeModule(moduleId: string, user: AuthenticatedUser) {
    const mod = await this.modulesRepo.findOne({
      where: { id: moduleId },
      relations: ['course'],
    });
    if (!mod) {
      throw new NotFoundException('Módulo no encontrado');
    }
    this.ensureOwnership(mod.course.instructorId, user);
    await this.modulesRepo.remove(mod);
    return { deleted: true, id: moduleId };
  }

  async addLesson(moduleId: string, dto: CreateLessonDto, user: AuthenticatedUser) {
    const mod = await this.modulesRepo.findOne({
      where: { id: moduleId },
      relations: ['lessons', 'course'],
    });
    if (!mod) {
      throw new NotFoundException('Módulo no encontrado');
    }
    this.ensureOwnership(mod.course.instructorId, user);
    const lesson = this.lessonsRepo.create({
      title: dto.title.trim(),
      type: dto.type ?? LessonType.VIDEO,
      content: dto.content?.trim(),
      videoUrl: dto.videoUrl?.trim(),
      order: dto.order ?? (mod.lessons?.length ?? 0) + 1,
      module: mod,
    });
    return this.lessonsRepo.save(lesson);
  }

  async updateLesson(lessonId: string, dto: UpdateLessonDto, user: AuthenticatedUser) {
    const lesson = await this.lessonsRepo.findOne({
      where: { id: lessonId },
      relations: ['module', 'module.course'],
    });
    if (!lesson) {
      throw new NotFoundException('Lección no encontrada');
    }
    this.ensureOwnership(lesson.module.course.instructorId, user);

    if (dto.title !== undefined) lesson.title = dto.title.trim();
    if (dto.type !== undefined) lesson.type = dto.type;
    if (dto.content !== undefined) lesson.content = dto.content.trim();
    if (dto.videoUrl !== undefined) lesson.videoUrl = dto.videoUrl.trim();
    if (dto.order !== undefined) lesson.order = dto.order;

    return this.lessonsRepo.save(lesson);
  }

  async removeLesson(lessonId: string, user: AuthenticatedUser) {
    const lesson = await this.lessonsRepo.findOne({
      where: { id: lessonId },
      relations: ['module', 'module.course'],
    });
    if (!lesson) {
      throw new NotFoundException('Lección no encontrada');
    }
    this.ensureOwnership(lesson.module.course.instructorId, user);
    await this.lessonsRepo.remove(lesson);
    return { deleted: true, id: lessonId };
  }

  async uploadLessonVideo(
    lessonId: string,
    file: Express.Multer.File,
    user: AuthenticatedUser,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Archivo de video requerido (campo "file")');
    }

    const lesson = await this.lessonsRepo.findOne({
      where: { id: lessonId },
      relations: ['module', 'module.course'],
    });
    if (!lesson) {
      throw new NotFoundException('Lección no encontrada');
    }
    this.ensureOwnership(lesson.module.course.instructorId, user);

    const safeName = (file.originalname || 'video.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `videos/${lesson.id}/${Date.now()}-${safeName}`;
    await this.s3Service.uploadBuffer(
      key,
      file.buffer,
      file.mimetype || 'video/mp4',
    );

    lesson.type = LessonType.VIDEO;
    lesson.videoKey = key;
    lesson.videoUrl = `/courses/lessons/${lesson.id}/video`;

    return this.lessonsRepo.save(lesson);
  }

  async getLessonVideoStream(lessonId: string) {
    const lesson = await this.lessonsRepo.findOne({ where: { id: lessonId } });
    if (!lesson) {
      throw new NotFoundException('Lección no encontrada');
    }
    if (!lesson.videoKey) {
      throw new NotFoundException('Esta lección no tiene un video almacenado en S3');
    }
    return this.s3Service.getObjectStream(lesson.videoKey);
  }
}