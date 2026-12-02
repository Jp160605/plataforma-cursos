import { Repository } from 'typeorm';
import { EventsService } from '../events/events.service';
import { Payment, PaymentStatus } from './entities/payment.entity';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let repo: Record<string, jest.Mock>;
  let eventsService: Record<string, jest.Mock>;

  beforeEach(() => {
    repo = {
      create: jest.fn((data) => ({ id: 'pay-1', ...data })),
      save: jest.fn(async (p) => p),
      find: jest.fn(),
      findOne: jest.fn(),
    };
    eventsService = {
      publish: jest.fn().mockResolvedValue(true),
    };

    service = new PaymentsService(
      repo as unknown as Repository<Payment>,
      eventsService as unknown as EventsService,
    );
  });

  it('publishes inscripcion.creada event when payment is created as COMPLETED', async () => {
    await service.create({
      studentId: 'stu-1',
      courseId: 'course-1',
      amount: 499,
      currency: 'mxn',
      paymentMethod: 'CARD',
    });

    expect(eventsService.publish).toHaveBeenCalledWith(
      'inscripcion.creada',
      expect.objectContaining({
        studentId: 'stu-1',
        courseId: 'course-1',
        amount: 499,
        currency: 'MXN',
      }),
    );
  });

  it('does not publish event for PENDING payment until updated to COMPLETED', async () => {
    const pending = await service.create({
      studentId: 'stu-1',
      courseId: 'course-1',
      amount: 299,
      status: PaymentStatus.PENDING,
    });
    expect(eventsService.publish).not.toHaveBeenCalled();

    repo.findOne.mockResolvedValue(pending);
    await service.updateStatus('pay-1', { status: PaymentStatus.COMPLETED });

    expect(eventsService.publish).toHaveBeenCalledTimes(1);
    expect(eventsService.publish).toHaveBeenCalledWith(
      'inscripcion.creada',
      expect.objectContaining({ paymentId: 'pay-1', studentId: 'stu-1' }),
    );
  });
});
