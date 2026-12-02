import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Quiz } from './quiz.entity';

export interface QuestionOption {
  id: string;
  text: string;
}

@Entity('questions')
export class Question {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  prompt: string;

  @Column({ type: 'jsonb' })
  options: QuestionOption[];

  @Column({ name: 'correct_option_id', length: 64 })
  correctOptionId: string;

  @Column({ type: 'int', default: 1 })
  points: number;

  @Column({ type: 'int', default: 1 })
  order: number;

  @ManyToOne(() => Quiz, (quiz) => quiz.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz: Quiz;
}
