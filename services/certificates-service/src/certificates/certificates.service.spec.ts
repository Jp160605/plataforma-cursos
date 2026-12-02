import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { EventsService } from '../events/events.service';
import { S3Service } from '../storage/s3.service';
import { CertificatesService } from './certificates.service';
import { Certificate } from './entities/certificate.entity';
import { PdfGeneratorService } from './pdf-generator.service';

describe('CertificatesService & PdfGeneratorService', () => {
  let service: CertificatesService;
  let pdfGenerator: PdfGeneratorService;
  let repo: Record<string, jest.Mock>;
  let s3Service: Record<string, jest.Mock>;
  let eventsService: Record<string, jest.Mock>;
  let configService: Record<string, jest.Mock>;

  beforeEach(() => {
    pdfGenerator = new PdfGeneratorService();
    repo = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 'cert-1', issuedAt: new Date(), ...data })),
      save: jest.fn(async (cert) => cert),
      find: jest.fn(),
    };
    s3Service = {
      uploadBuffer: jest.fn(async (key) => key),
      getObjectBuffer: jest.fn(),
    };
    eventsService = { subscribe: jest.fn() };
    configService = { get: jest.fn((_, def) => def) };

    service = new CertificatesService(
      repo as unknown as Repository<Certificate>,
      pdfGenerator,
      s3Service as unknown as S3Service,
      eventsService as unknown as EventsService,
      configService as unknown as ConfigService,
    );
  });

  it('generates a valid PDF buffer starting with %PDF-', async () => {
    const buffer = await pdfGenerator.generateCertificatePdf({
      certificateCode: 'CERT-TEST-1234',
      recipientName: 'Ana López',
      courseTitle: 'Microservicios NestJS',
      issuedAt: new Date('2026-01-15T00:00:00Z'),
    });

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(500);
  });

  it('issues certificate, generates PDF and uploads to S3', async () => {
    repo.findOne.mockResolvedValue(null);

    const cert = await service.issueCertificate({
      studentId: 'stu-1',
      courseId: 'course-1',
      recipientName: 'Carlos Ruiz',
      courseTitle: 'Arquitectura Moderna',
    });

    expect(cert.certificateCode).toMatch(/^CERT-/);
    expect(cert.pdfKey).toBe(`certificates/${cert.certificateCode}.pdf`);
    expect(cert.pdfUrl).toBe(`/certificates/${cert.certificateCode}/pdf`);
    expect(s3Service.uploadBuffer).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundException for unknown verification code', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findByCode('CERT-INVALID')).rejects.toThrow(NotFoundException);
  });
});
