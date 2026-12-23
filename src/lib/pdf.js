import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export async function extractTextFromPdf(file) {
  if (!file) {
    throw new Error('Please choose a PDF file first.');
  }
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('That file does not look like a PDF. Please upload a .pdf file or paste your resume text.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('This PDF is larger than 10 MB. Please try a smaller file or paste your resume text.');
  }

  let arrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    throw new Error('Could not read that file from your device. Please try again or paste your resume text.');
  }

  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  } catch {
    throw new Error(
      'This PDF could not be opened (it may be corrupted or password-protected). You can paste your resume text instead.'
    );
  }

  const maxPages = Math.min(pdf.numPages, 12);
  const pageTexts = [];

  for (let i = 1; i <= maxPages; i += 1) {
    try {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => (typeof item.str === 'string' ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (text) pageTexts.push(text);
    } catch {
      // Skip unreadable individual page and keep what we can read
    }
  }

  const combined = pageTexts.join('\n\n').trim();
  if (!combined) {
    throw new Error(
      'No readable text was found in this PDF (it may be a scanned image). Please paste your resume text instead.'
    );
  }

  return {
    text: combined,
    pageCount: pdf.numPages,
    fileName: file.name,
  };
}
