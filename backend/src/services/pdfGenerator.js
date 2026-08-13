import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const columnLabels = {
  bn: {
    bankCode: 'ব্যাংক কোড (Bank Code)',
    donorName: 'দাতার নাম (Donor Name)',
    donorPhone: 'ফোন নম্বর (Phone)',
    donorEmail: 'ইমেইল (Email)',
    amount: 'টাকার পরিমাণ (Amount)',
    date: 'তারিখ (Date)',
    status: 'অবস্থা (Status)',
    mrNumber: 'এমআর নম্বর (MR No)',
    submittedBy: 'জমা প্রদানকারী (Submitted By)',
  },
  en: {
    bankCode: 'Bank Code',
    donorName: 'Donor Name',
    donorPhone: 'Phone',
    donorEmail: 'Email',
    amount: 'Amount',
    date: 'Date',
    status: 'Status',
    mrNumber: 'MR No',
    submittedBy: 'Submitted By',
  },
};

const statusLabels = {
  bn: {
    pending_tl_approval: 'টিম লিডার অনুমোদনের অপেক্ষায়',
    rejected_by_tl: 'টিম লিডার দ্বারা প্রত্যাখ্যাত',
    approved_by_tl: 'টিম লিডার অনুমোদিত',
    pending_admin_settlement: 'অ্যাডমিন নিষ্পত্তির অপেক্ষায়',
    settled_with_admin: 'নিষ্পত্তি সম্পন্ন',
  },
  en: {
    pending_tl_approval: 'Pending TL Approval',
    rejected_by_tl: 'Rejected by TL',
    approved_by_tl: 'Approved by TL',
    pending_admin_settlement: 'Pending Admin Settlement',
    settled_with_admin: 'Settled with Admin',
  },
};

/**
 * Generates a clean tabular PDF report.
 * @param {Object} params
 * @param {string} params.title Report Title
 * @param {Array} params.rows Data rows
 * @param {Array} params.columns Column keys
 * @param {string} params.lang Language ('bn' | 'en')
 * @returns {Promise<string>} Download URL path (e.g. /uploads/reports/report_123.pdf)
 */
export const generateReportPDF = async ({ title, rows = [], columns = [], lang = 'bn' }) => {
  const currentLang = lang === 'en' ? 'en' : 'bn';
  const labels = columnLabels[currentLang];
  const sLabels = statusLabels[currentLang];

  return new Promise((resolve, reject) => {
    try {
      const reportsDir = path.join(__dirname, '../../uploads/reports');
      if (!fs.existsSync(reportsDir)) {
        fs.mkdirSync(reportsDir, { recursive: true });
      }

      const fileName = `report_${Date.now()}.pdf`;
      const filePath = path.join(reportsDir, fileName);
      const writeStream = fs.createWriteStream(filePath);

      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      doc.pipe(writeStream);

      const defaultTitle = currentLang === 'bn' ? 'মাটির ব্যাংক - কালেকশন রিপোর্ট' : 'Matir Bank - Collection Report';
      const createdLabel = currentLang === 'bn' ? 'তৈরির সময়: ' : 'Generated At: ';
      const locale = currentLang === 'bn' ? 'bn-BD' : 'en-US';

      // Title & Header
      doc.fontSize(18).fillColor('#cc4b13').text(title || defaultTitle, { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).fillColor('#666666').text(`${createdLabel}${new Date().toLocaleString(locale)}`, { align: 'center' });
      doc.moveDown(1.5);

      if (!columns || columns.length === 0) {
        columns = ['bankCode', 'donorName', 'donorPhone', 'amount', 'date', 'status'];
      }

      // Draw table header
      const startX = 40;
      let startY = doc.y;
      const tableWidth = 515;
      const colWidth = tableWidth / columns.length;

      // Header row background
      doc.rect(startX, startY, tableWidth, 25).fill('#fef6f1');
      doc.fillColor('#3b0f07').fontSize(9).font('Helvetica-Bold');

      columns.forEach((colKey, index) => {
        const text = labels[colKey] || colKey;
        doc.text(text, startX + index * colWidth + 5, startY + 7, {
          width: colWidth - 10,
          align: colKey === 'amount' ? 'right' : 'left',
        });
      });

      startY += 25;
      doc.font('Helvetica').fontSize(8).fillColor('#333333');

      let totalSum = 0;

      rows.forEach((row, rowIndex) => {
        if (startY > 750) {
          doc.addPage();
          startY = 40;
        }

        if (rowIndex % 2 === 1) {
          doc.rect(startX, startY, tableWidth, 20).fill('#f9f9f9');
          doc.fillColor('#333333');
        }

        columns.forEach((colKey, index) => {
          let val = row[colKey] || '';
          if (colKey === 'amount') {
            totalSum += Number(val) || 0;
            val = `Tk ${Number(val).toLocaleString(locale)}`;
          } else if (colKey === 'date' && val) {
            val = new Date(val).toLocaleDateString(locale);
          } else if (colKey === 'status') {
            val = sLabels[val] || val;
          }

          doc.text(String(val), startX + index * colWidth + 5, startY + 5, {
            width: colWidth - 10,
            align: colKey === 'amount' ? 'right' : 'left',
          });
        });

        startY += 20;
      });

      // Total summary row if amount is present
      if (columns.includes('amount')) {
        doc.moveDown();
        doc.rect(startX, startY + 5, tableWidth, 25).fill('#e17024');
        doc.fillColor('#ffffff').fontSize(10).font('Helvetica-Bold');
        const grandTotalLabel = currentLang === 'bn' ? 'সর্বমোট টাকা (Total): Tk ' : 'Grand Total: Tk ';
        doc.text(`${grandTotalLabel}${totalSum.toLocaleString(locale)}`, startX + 10, startY + 12, {
          width: tableWidth - 20,
          align: 'right',
        });
      }

      doc.end();

      writeStream.on('finish', () => {
        resolve(`/uploads/reports/${fileName}`);
      });

      writeStream.on('error', (err) => {
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
};
