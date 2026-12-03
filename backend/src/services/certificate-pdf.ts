import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib';

export interface CertificateInput {
  certId: string;
  customerName: string;
  productName: string;
  issuedAt: string; // ISO date
  validationCode: string;
  companyName?: string;
}

function drawCentered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = rgb(0.1, 0.1, 0.15)) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: (page.getWidth() - width) / 2, y, size, font, color });
}

/**
 * Generate a landscape A4 completion certificate as a PDF buffer.
 * Uses only standard fonts so it works in any runtime without bundling font files.
 */
export async function generateCertificatePdf(input: CertificateInput): Promise<Buffer> {
  const doc = await PDFDocument.create();
  // A4 landscape (842 x 595 pt)
  const page = doc.addPage([842, 595]);
  const { width, height } = page.getSize();

  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const helveticaOblique = await doc.embedFont(StandardFonts.HelveticaOblique);

  const accent = rgb(0.13, 0.55, 0.42);
  const dark = rgb(0.1, 0.1, 0.15);
  const muted = rgb(0.45, 0.45, 0.5);

  // Outer border
  page.drawRectangle({
    x: 24, y: 24, width: width - 48, height: height - 48,
    borderColor: accent, borderWidth: 3,
  });
  page.drawRectangle({
    x: 34, y: 34, width: width - 68, height: height - 68,
    borderColor: rgb(0.85, 0.9, 0.88), borderWidth: 1,
  });

  if (input.companyName) {
    drawCentered(page, input.companyName.toUpperCase(), height - 100, helveticaBold, 16, muted);
  }

  drawCentered(page, 'CERTIFICADO DE CONCLUSAO', height - 160, helveticaBold, 34, dark);
  drawCentered(page, 'Certificamos que', height - 220, helvetica, 16, muted);
  drawCentered(page, input.customerName, height - 270, helveticaBold, 30, accent);
  drawCentered(page, 'concluiu com exito o curso', height - 320, helvetica, 16, muted);
  drawCentered(page, input.productName, height - 365, helveticaBold, 22, dark);

  const issued = new Date(input.issuedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  drawCentered(page, `Emitido em ${issued}`, height - 420, helveticaOblique, 14, muted);

  // Footer: certificate id + validation code
  page.drawText(`ID: ${input.certId}`, { x: 60, y: 60, size: 9, font: helvetica, color: muted });
  const codeText = `Codigo de validacao: ${input.validationCode}`;
  const codeWidth = helvetica.widthOfTextAtSize(codeText, 9);
  page.drawText(codeText, { x: width - 60 - codeWidth, y: 60, size: 9, font: helvetica, color: muted });

  const bytes = await doc.save();
  return Buffer.from(bytes);
}
