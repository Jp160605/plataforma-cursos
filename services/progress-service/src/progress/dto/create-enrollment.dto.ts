import { IsInt, IsNotEmpty, IsOptional, IsUUID, Min } from 'class-validator';

export class CreateEnrollmentDto {
  @IsUUID()
  @IsOptional()
  studentId?: string;

  @IsUUID()
  @IsNotEmpty()
  courseId: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  totalLessons?: number;
}
