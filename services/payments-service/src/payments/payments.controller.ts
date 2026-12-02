import {
  Body,
  Controller,
  ForbiddenException,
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
import { CreatePaymentDto, UpdatePaymentStatusDto } from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  create(@Body() dto: CreatePaymentDto, @Req() req: AuthenticatedRequest) {
    const studentId =
      req.user.role === UserRole.ALUMNO
        ? req.user.userId
        : (dto.studentId ?? req.user.userId);

    return this.paymentsService.create({ ...dto, studentId });
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  findAll() {
    return this.paymentsService.findAll();
  }

  @Get('me')
  findMine(@Req() req: AuthenticatedRequest) {
    return this.paymentsService.findByStudent(req.user.userId);
  }

  @Get('students/:studentId')
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (req.user.role === UserRole.ALUMNO && studentId !== req.user.userId) {
      throw new ForbiddenException('Solo puedes consultar tus propios pagos');
    }
    return this.paymentsService.findByStudent(studentId);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentStatusDto,
  ) {
    return this.paymentsService.updateStatus(id, dto);
  }
}
