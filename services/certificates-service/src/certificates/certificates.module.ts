import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsService } from '../events/events.service';
import { S3Service } from '../storage/s3.service';
import { CertificatesController } from './certificates.controller';
import { CertificatesService } from './certificates.service';
import { Certificate } from './entities/certificate.entity';
import { PdfGeneratorService } from './pdf-generator.service';

@Module({
  imports: [TypeOrmModule.forFeature([Certificate])],
  controllers: [CertificatesController],
  providers: [CertificatesService, PdfGeneratorService, S3Service, EventsService],
  exports: [CertificatesService],
})
export class CertificatesModule {}
