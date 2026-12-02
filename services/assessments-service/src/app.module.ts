import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssessmentsModule } from './assessments/assessments.module';
import { Question } from './assessments/entities/question.entity';
import { QuizAttempt } from './assessments/entities/quiz-attempt.entity';
import { Quiz } from './assessments/entities/quiz.entity';
import { AuthModule } from './auth/auth.module';
import { envValidationSchema } from './config/env.validation';
import { ObservabilityModule } from './observability/observability.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5435),
        username: config.get<string>('DB_USER'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_NAME', 'assessments_db'),
        entities: [Quiz, Question, QuizAttempt],
        synchronize: config.get<string>('NODE_ENV') !== 'production',
      }),
    }),
    ObservabilityModule,
    AuthModule,
    AssessmentsModule,
  ],
})
export class AppModule {}
