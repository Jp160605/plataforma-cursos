import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { UserRole } from '../auth/auth.types';
import { AssessmentsService } from './assessments.service';
import { Question } from './entities/question.entity';
import { QuizAttempt } from './entities/quiz-attempt.entity';
import { Quiz } from './entities/quiz.entity';

describe('AssessmentsService', () => {
  let service: AssessmentsService;
  let quizzesRepo: Record<string, jest.Mock>;
  let questionsRepo: Record<string, jest.Mock>;
  let attemptsRepo: Record<string, jest.Mock>;

  beforeEach(() => {
    quizzesRepo = {
      create: jest.fn((data) => ({ id: 'quiz-1', ...data })),
      save: jest.fn(async (q) => q),
      find: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn(),
    };
    questionsRepo = {
      create: jest.fn((data) => ({ id: 'q-1', ...data })),
      save: jest.fn(async (q) => q),
    };
    attemptsRepo = {
      create: jest.fn((data) => ({ id: 'att-1', submittedAt: new Date(), ...data })),
      save: jest.fn(async (a) => a),
      find: jest.fn(),
    };

    service = new AssessmentsService(
      quizzesRepo as unknown as Repository<Quiz>,
      questionsRepo as unknown as Repository<Question>,
      attemptsRepo as unknown as Repository<QuizAttempt>,
    );
  });

  it('rejects question when correctOptionId is not in options', async () => {
    await expect(
      service.createQuiz({
        courseId: 'course-1',
        title: 'Quiz Inválido',
        questions: [
          {
            prompt: 'Pregunta 1',
            options: [
              { id: 'a', text: 'Opción A' },
              { id: 'b', text: 'Opción B' },
            ],
            correctOptionId: 'z',
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('hides correctOptionId when role is ALUMNO and exposes it to INSTRUCTOR', async () => {
    const sampleQuiz = {
      id: 'quiz-1',
      courseId: 'course-1',
      title: 'Quiz 1',
      passingScore: 70,
      questions: [
        {
          id: 'q1',
          prompt: 'P1',
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
          correctOptionId: 'a',
          points: 1,
          order: 1,
        },
      ],
    };
    quizzesRepo.findOne.mockResolvedValue(sampleQuiz);

    const forStudent = await service.findQuizById('quiz-1', UserRole.ALUMNO);
    const forInstructor = await service.findQuizById('quiz-1', UserRole.INSTRUCTOR);

    expect('correctOptionId' in forStudent.questions[0]).toBe(false);
    expect((forInstructor.questions[0] as Question).correctOptionId).toBe('a');
  });

  it('auto-grades attempt accurately and computes passed flag', async () => {
    quizzesRepo.findOne.mockResolvedValue({
      id: 'quiz-1',
      courseId: 'course-1',
      passingScore: 70,
      questions: [
        { id: 'q1', correctOptionId: 'a', points: 2, order: 1 },
        { id: 'q2', correctOptionId: 'b', points: 2, order: 2 },
      ],
    });

    const fail = await service.submitAttempt('quiz-1', 'stu-1', {
      answers: [
        { questionId: 'q1', selectedOptionId: 'a' },
        { questionId: 'q2', selectedOptionId: 'a' },
      ],
    });
    expect(fail.score).toBe(50);
    expect(fail.passed).toBe(false);

    const pass = await service.submitAttempt('quiz-1', 'stu-1', {
      answers: [
        { questionId: 'q1', selectedOptionId: 'a' },
        { questionId: 'q2', selectedOptionId: 'b' },
      ],
    });
    expect(pass.score).toBe(100);
    expect(pass.passed).toBe(true);
  });
});
