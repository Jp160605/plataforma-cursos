import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../auth/auth.types';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateQuizDto, UpdateQuizDto } from './dto/create-quiz.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { Question } from './entities/question.entity';
import { GradedAnswer, QuizAttempt } from './entities/quiz-attempt.entity';
import { Quiz } from './entities/quiz.entity';

@Injectable()
export class AssessmentsService {
  constructor(
    @InjectRepository(Quiz)
    private readonly quizzesRepo: Repository<Quiz>,
    @InjectRepository(Question)
    private readonly questionsRepo: Repository<Question>,
    @InjectRepository(QuizAttempt)
    private readonly attemptsRepo: Repository<QuizAttempt>,
  ) {}

  private validateQuestionOptions(dto: CreateQuestionDto) {
    const optionIds = new Set(dto.options.map((o) => o.id));
    if (optionIds.size !== dto.options.length) {
      throw new BadRequestException('Las opciones de la pregunta tienen IDs duplicados');
    }
    if (!optionIds.has(dto.correctOptionId)) {
      throw new BadRequestException(
        `correctOptionId "${dto.correctOptionId}" debe coincidir con una de las opciones`,
      );
    }
  }

  private sanitizeQuizForRole(quiz: Quiz, role: UserRole) {
    const sortedQuestions = [...(quiz.questions ?? [])].sort(
      (a, b) => a.order - b.order,
    );

    if (role === UserRole.ALUMNO) {
      return {
        ...quiz,
        questions: sortedQuestions.map((q) => ({
          id: q.id,
          prompt: q.prompt,
          options: q.options,
          points: q.points,
          order: q.order,
        })),
      };
    }

    return {
      ...quiz,
      questions: sortedQuestions,
    };
  }

  async createQuiz(dto: CreateQuizDto) {
    const questionEntities: Question[] = [];
    if (dto.questions && dto.questions.length > 0) {
      dto.questions.forEach((qDto, index) => {
        this.validateQuestionOptions(qDto);
        questionEntities.push(
          this.questionsRepo.create({
            prompt: qDto.prompt.trim(),
            options: qDto.options.map((o) => ({
              id: o.id.trim(),
              text: o.text.trim(),
            })),
            correctOptionId: qDto.correctOptionId.trim(),
            points: qDto.points ?? 1,
            order: qDto.order ?? index + 1,
          }),
        );
      });
    }

    const quiz = this.quizzesRepo.create({
      courseId: dto.courseId,
      lessonId: dto.lessonId,
      title: dto.title.trim(),
      description: dto.description?.trim(),
      passingScore: dto.passingScore ?? 70,
      questions: questionEntities,
    });

    return this.quizzesRepo.save(quiz);
  }

  async updateQuiz(quizId: string, dto: UpdateQuizDto) {
    const quiz = await this.quizzesRepo.findOne({ where: { id: quizId } });
    if (!quiz) {
      throw new NotFoundException('Quiz no encontrado');
    }

    if (dto.title !== undefined) quiz.title = dto.title.trim();
    if (dto.description !== undefined) quiz.description = dto.description.trim();
    if (dto.lessonId !== undefined) quiz.lessonId = dto.lessonId;
    if (dto.passingScore !== undefined) quiz.passingScore = dto.passingScore;

    return this.quizzesRepo.save(quiz);
  }

  async removeQuiz(quizId: string) {
    const quiz = await this.quizzesRepo.findOne({ where: { id: quizId } });
    if (!quiz) {
      throw new NotFoundException('Quiz no encontrado');
    }
    await this.quizzesRepo.remove(quiz);
    return { deleted: true, id: quizId };
  }

  async addQuestion(quizId: string, dto: CreateQuestionDto) {
    this.validateQuestionOptions(dto);
    const quiz = await this.quizzesRepo.findOne({
      where: { id: quizId },
      relations: ['questions'],
    });
    if (!quiz) {
      throw new NotFoundException('Quiz no encontrado');
    }

    const question = this.questionsRepo.create({
      prompt: dto.prompt.trim(),
      options: dto.options.map((o) => ({
        id: o.id.trim(),
        text: o.text.trim(),
      })),
      correctOptionId: dto.correctOptionId.trim(),
      points: dto.points ?? 1,
      order: dto.order ?? (quiz.questions?.length ?? 0) + 1,
      quiz,
    });

    return this.questionsRepo.save(question);
  }

  async findQuizzesByCourse(courseId: string, role: UserRole) {
    const quizzes = await this.quizzesRepo.find({
      where: { courseId },
      relations: ['questions'],
      order: { createdAt: 'ASC' },
    });
    return quizzes.map((q) => this.sanitizeQuizForRole(q, role));
  }

  async findQuizById(quizId: string, role: UserRole) {
    const quiz = await this.quizzesRepo.findOne({
      where: { id: quizId },
      relations: ['questions'],
    });
    if (!quiz) {
      throw new NotFoundException('Quiz no encontrado');
    }
    return this.sanitizeQuizForRole(quiz, role);
  }

  async submitAttempt(
    quizId: string,
    studentId: string,
    dto: SubmitAttemptDto,
  ) {
    const quiz = await this.quizzesRepo.findOne({
      where: { id: quizId },
      relations: ['questions'],
    });
    if (!quiz) {
      throw new NotFoundException('Quiz no encontrado');
    }
    if (!quiz.questions || quiz.questions.length === 0) {
      throw new BadRequestException('El quiz no tiene preguntas configuradas');
    }

    const answerMap = new Map(
      dto.answers.map((a) => [a.questionId, a.selectedOptionId.trim()]),
    );

    let earnedPoints = 0;
    let totalPoints = 0;
    const gradedAnswers: GradedAnswer[] = [];

    const sortedQuestions = [...quiz.questions].sort((a, b) => a.order - b.order);
    for (const question of sortedQuestions) {
      const selected = answerMap.get(question.id) ?? '';
      const isCorrect = selected === question.correctOptionId;
      const pointsEarned = isCorrect ? question.points : 0;

      totalPoints += question.points;
      earnedPoints += pointsEarned;

      gradedAnswers.push({
        questionId: question.id,
        selectedOptionId: selected,
        correctOptionId: question.correctOptionId,
        isCorrect,
        earnedPoints: pointsEarned,
        maxPoints: question.points,
      });
    }

    const score =
      totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
    const passed = score >= quiz.passingScore;

    const attempt = this.attemptsRepo.create({
      studentId,
      quiz,
      answers: gradedAnswers,
      earnedPoints,
      totalPoints,
      score,
      passed,
    });

    const saved = await this.attemptsRepo.save(attempt);

    return {
      id: saved.id,
      quizId: quiz.id,
      courseId: quiz.courseId,
      studentId: saved.studentId,
      earnedPoints: saved.earnedPoints,
      totalPoints: saved.totalPoints,
      score: saved.score,
      passingScore: quiz.passingScore,
      passed: saved.passed,
      submittedAt: saved.submittedAt,
      answers: saved.answers,
    };
  }

  async findStudentAttempts(quizId: string, studentId: string) {
    return this.attemptsRepo.find({
      where: {
        studentId,
        quiz: { id: quizId },
      },
      order: { submittedAt: 'DESC' },
    });
  }

  async findCourseAttempts(courseId: string) {
    return this.attemptsRepo.find({
      where: {
        quiz: { courseId },
      },
      relations: ['quiz'],
      order: { submittedAt: 'DESC' },
    });
  }
}
