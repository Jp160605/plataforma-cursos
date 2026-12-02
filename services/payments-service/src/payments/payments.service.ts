import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventsService } from '../events/events.service';
import { CreatePaymentDto, UpdatePaymentStatusDto } from './dto/create-payment.dto';
import { Payment, PaymentStatus } from './entities/payment.entity';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    private readonly eventsService: EventsService,
  ) {}

  private async emitEnrollmentEventIfCompleted(payment: Payment) {
    if (payment.status !== PaymentStatus.COMPLETED) return;
    await this.eventsService.publish('inscripcion.creada', {
      paymentId: payment.id,
      studentId: payment.studentId,
      courseId: payment.courseId,
      amount: Number(payment.amount),
      currency: payment.currency,
      occurredAt: new Date().toISOString(),
    });
  }

  async create(dto: CreatePaymentDto & { studentId: string }) {
    const payment = this.paymentsRepo.create({
      studentId: dto.studentId,
      courseId: dto.courseId,
      amount: dto.amount,
      currency: (dto.currency ?? 'MXN').toUpperCase(),
      paymentMethod: dto.paymentMethod,
      status: dto.status ?? PaymentStatus.COMPLETED,
    });

    const saved = await this.paymentsRepo.save(payment);
    await this.emitEnrollmentEventIfCompleted(saved);
    return saved;
  }

  async findAll() {
    return this.paymentsRepo.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findByStudent(studentId: string) {
    return this.paymentsRepo.find({
      where: { studentId },
      order: { createdAt: 'DESC' },
    });
  }

  async updateStatus(id: string, dto: UpdatePaymentStatusDto) {
    const payment = await this.paymentsRepo.findOne({ where: { id } });
    if (!payment) {
      throw new NotFoundException(`Pago con ID ${id} no encontrado`);
    }

    const previousStatus = payment.status;
    payment.status = dto.status;
    const saved = await this.paymentsRepo.save(payment);
    if (previousStatus !== PaymentStatus.COMPLETED && saved.status === PaymentStatus.COMPLETED) {
      await this.emitEnrollmentEventIfCompleted(saved);
    }
    return saved;
  }
}
