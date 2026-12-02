import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { AuthenticatedRequest, UserRole } from '../auth/auth.types';
import { CertificatesService } from './certificates.service';
import { IssueCertificateDto } from './dto/issue-certificate.dto';

@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  issue(@Body() dto: IssueCertificateDto) {
    return this.certificatesService.issueCertificate(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  myCertificates(@Req() req: AuthenticatedRequest) {
    return this.certificatesService.findByStudent(req.user.userId);
  }

  @Get('students/:studentId')
  @UseGuards(JwtAuthGuard)
  byStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (req.user.role === UserRole.ALUMNO && studentId !== req.user.userId) {
      throw new ForbiddenException('Solo puedes consultar tus propios certificados');
    }
    return this.certificatesService.findByStudent(studentId);
  }

  @Get('verify/:code')
  verifyByCode(@Param('code') code: string) {
    return this.certificatesService.findByCode(code);
  }

  @Get(':code/pdf')
  async downloadPdf(@Param('code') code: string, @Res() res: Response) {
    const { buffer, filename } = await this.certificatesService.getCertificatePdf(code);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}
