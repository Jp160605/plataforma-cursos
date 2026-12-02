import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsService } from '../events/events.service';
import { Enrollment } from './entities/enrollment.entity';
import { LessonProgress } from './entities/lesson-progress.entity';
import { ProgresoPolicy } from './progreso.policy';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';

@Module({
  imports: [TypeOrmModule.forFeature([LessonProgress, Enrollment])],
  controllers: [ProgressController],
  providers: [ProgressService, ProgresoPolicy, EventsService],
  exports: [ProgressService],
})
export class ProgressModule {}
