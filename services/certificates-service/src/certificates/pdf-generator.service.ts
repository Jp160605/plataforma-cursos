import { Injectable } from '@nestjs/common';
import PDFDocument = require('pdfkit');

export interface CertificatePdfData {
  certificateCode: string;
  recipientName: string;
  courseTitle: string;
  issuedAt: Date;
}

@Injectable()
export class PdfGeneratorService {
  generateCertificatePdf(data: CertificatePdfData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 50,
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const width = doc.page.width;
      const height = doc.page.height;

      // Fondo blanco hielo y doble marco Índigo & Pizarra
      doc.rect(0, 0, width, height).fill('#F8FAFC');
      doc
        .lineWidth(4)
        .strokeColor('#0F172A')
        .rect(24, 24, width - 48, height - 48)
        .stroke();
      doc
        .lineWidth(1.5)
        .strokeColor('#4F46E5')
        .rect(36, 36, width - 72, height - 72)
        .stroke();

      // Encabezado
      doc
        .fillColor('#4F46E5')
        .font('Helvetica-Bold')
        .fontSize(14)
        .text('AULAPRO · PLATAFORMA DE CURSOS', 0, 72, { align: 'center' });

      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(36)
        .text('CERTIFICADO DE FINALIZACIÓN', 0, 112, { align: 'center' });

      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(15)
        .text('Se otorga el presente reconocimiento a:', 0, 180, { align: 'center' });

      // Nombre del estudiante
      doc
        .fillColor('#4F46E5')
        .font('Helvetica-Bold')
        .fontSize(30)
        .text(data.recipientName || 'Estudiante Certificado', 60, 215, {
          align: 'center',
          width: width - 120,
        });

      doc
        .fillColor('#52606D')
        .font('Helvetica')
        .fontSize(15)
        .text('por haber completado satisfactoriamente el curso:', 0, 278, {
          align: 'center',
        });

      // Título del curso
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(22)
        .text(data.courseTitle || 'Curso Completado', 70, 312, {
          align: 'center',
          width: width - 140,
        });

      // Línea divisoria
      doc
        .moveTo(width * 0.25, 385)
        .lineTo(width * 0.75, 385)
        .lineWidth(1)
        .strokeColor('#0EA5E9')
        .stroke();

      // Metadatos y código verificable
      const formattedDate = data.issuedAt.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(12)
        .text(`Fecha de emisión: ${formattedDate}`, 0, 412, { align: 'center' });

      doc
        .fillColor('#4F46E5')
        .font('Helvetica-Bold')
        .fontSize(13)
        .text(`Código verificable: ${data.certificateCode}`, 0, 440, {
          align: 'center',
        });

      doc
        .fillColor('#7B8794')
        .font('Helvetica')
        .fontSize(10)
        .text(
          'Verifica la autenticidad de este diploma en el portal de verificación pública.',
          0,
          476,
          { align: 'center' },
        );

      doc.end();
    });
  }
}
