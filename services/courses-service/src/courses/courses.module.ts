import { Module as NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { S3Service } from '../storage/s3.service';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { Course } from './entities/course.entity';
import { Lesson } from './entities/lesson.entity';
import { Module } from './entities/module.entity';

@NestModule({
  imports: [TypeOrmModule.forFeature([Course, Module, Lesson])],
  controllers: [CoursesController],
  providers: [CoursesService, S3Service],
  exports: [CoursesService],
})
export class CoursesModule {}