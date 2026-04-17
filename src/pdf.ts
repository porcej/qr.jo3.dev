import { jsPDF } from "jspdf";

/** One-page A4 PDF with a title and the QR image (for printing or sharing). */
export function downloadQrPdf(title: string, canvas: HTMLCanvasElement): void {
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 18;
  let y = margin;

  const heading = title.trim() || "QR code";
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  const titleLines = pdf.splitTextToSize(heading, pageW - margin * 2);
  pdf.text(titleLines, margin, y + 6);
  y += titleLines.length * 7 + 10;

  const imgData = canvas.toDataURL("image/png", 1.0);
  const maxW = pageW - margin * 2;
  let imgW = maxW;
  let imgH = (canvas.height / canvas.width) * imgW;
  const maxImgH = pageH - margin - y;
  if (imgH > maxImgH) {
    const scale = maxImgH / imgH;
    imgH *= scale;
    imgW *= scale;
  }
  const x = margin + (maxW - imgW) / 2;
  pdf.addImage(imgData, "PNG", x, y, imgW, imgH);

  const safe =
    heading
      .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 80) || "qr-code";
  pdf.save(`${safe}.pdf`);
}
