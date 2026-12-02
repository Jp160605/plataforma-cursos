import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { EventsService } from '../events/events.service';
import { S3Service } from '../storage/s3.service';
import { IssueCertificateDto } from './dto/issue-certificate.dto';
import { Certificate } from './entities/certificate.entity';
import { PdfGeneratorService } from './pdf-generator.service';

@Injectable()
export class CertificatesService implements OnModuleInit {
  private readonly logger = new Logger(CertificatesService.name);

  constructor(
    @InjectRepository(Certificate)
    private readonly certificatesRepo: Repository<Certificate>,
    private readonly pdfGenerator: PdfGeneratorService,
    private readonly s3Service: S3Service,
    private readonly eventsService: EventsService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.eventsService.subscribe(
      'certificates.curso.completado',
      'curso.completado',
      async (payload) => {
        const studentId =
          typeof payload.studentId === 'string' ? payload.studentId : '';
        const courseId =
          typeof payload.courseId === 'string' ? payload.courseId : '';
        if (!studentId || !courseId) return;

        this.logger.log(
          `Emitiendo certificado automático vía RabbitMQ: student=${studentId} course=${courseId}`,
        );
        await this.issueCertificate({
          studentId,
          courseId,
          recipientName:
            typeof payload.recipientName === 'string'
              ? payload.recipientName
              : undefined,
          courseTitle:
            typeof payload.courseTitle === 'string'
              ? payload.courseTitle
              : undefined,
        });
      },
    );
  }

  private generateCertificateCode(): string {
    const token = randomBytes(4).toString('hex').toUpperCase();
    return `CERT-${Date.now().toString(36).toUpperCase()}-${token}`;
  }

  private async fetchCourseTitle(courseId: string): Promise<string | undefined> {
    const baseUrl = this.configService.get<string>(
      'COURSES_SERVICE_URL',
      'http://localhost:3002',
    );
    try {
      const res = await fetch(`${baseUrl}/courses/${courseId}/summary`);
      if (!res.ok) return undefined;
      const data = (await res.json()) as { title?: string };
      return data.title;
    } catch {
      return undefined;
    }
  }

  private async generateAndStorePdf(cert: Certificate): Promise<Certificate> {
    const pdfBuffer = await this.pdfGenerator.generateCertificatePdf({
      certificateCode: cert.certificateCode,
      recipientName: cert.recipientName || `Alumno ${cert.studentId.slice(0, 8)}`,
      courseTitle: cert.courseTitle || 'Curso Completado',
      issuedAt: cert.issuedAt ?? new Date(),
    });

    const pdfKey = `certificates/${cert.certificateCode}.pdf`;
    try {
      await this.s3Service.uploadBuffer(pdfKey, pdfBuffer, 'application/pdf');
      cert.pdfKey = pdfKey;
      cert.pdfUrl = `/certificates/${cert.certificateCode}/pdf`;
      return this.certificatesRepo.save(cert);
    } catch (err) {
      this.logger.error(
        `Error subiendo PDF ${pdfKey} a S3: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return cert;
    }
  }

  async issueCertificate(dto: IssueCertificateDto) {
    const resolvedTitle = dto.courseTitle || (await this.fetchCourseTitle(dto.courseId));

    let cert = await this.certificatesRepo.findOne({
      where: {
        studentId: dto.studentId,
        courseId: dto.courseId,
      },
    });

    if (cert) {
      if (dto.recipientName) cert.recipientName = dto.recipientName;
      if (resolvedTitle) cert.courseTitle = resolvedTitle;
      cert = await this.certificatesRepo.save(cert);
    } else {
      cert = this.certificatesRepo.create({
        studentId: dto.studentId,
        courseId: dto.courseId,
        recipientName: dto.recipientName,
        courseTitle: resolvedTitle,
        certificateCode: this.generateCertificateCode(),
      });
      cert = await this.certificatesRepo.save(cert);
    }

    return this.generateAndStorePdf(cert);
  }

  async getCertificatePdf(code: string): Promise<{ buffer: Buffer; filename: string }> {
    let cert = await this.findByCode(code);

    if (!cert.pdfKey) {
      cert = await this.generateAndStorePdf(cert);
    }

    if (cert.pdfKey) {
      try {
        const buffer = await this.s3Service.getObjectBuffer(cert.pdfKey);
        return { buffer, filename: `${cert.certificateCode}.pdf` };
      } catch {
        // Si el archivo fue limpiado del S3 local, lo regeneramos y guardamos
      }
    }

    const buffer = await this.pdfGenerator.generateCertificatePdf({
      certificateCode: cert.certificateCode,
      recipientName: cert.recipientName || `Alumno ${cert.studentId.slice(0, 8)}`,
      courseTitle: cert.courseTitle || 'Curso Completado',
      issuedAt: cert.issuedAt ?? new Date(),
    });
    return { buffer, filename: `${cert.certificateCode}.pdf` };
  }

  async findByStudent(studentId: string) {
    return this.certificatesRepo.find({
      where: { studentId },
      order: { issuedAt: 'DESC' },
    });
  }

  async findByCode(code: string) {
    const cert = await this.certificatesRepo.findOne({
      where: { certificateCode: code },
    });

    if (!cert) {
      throw new NotFoundException(`Certificado con código ${code} no encontrado`);
    }

    return cert;
  }
}
