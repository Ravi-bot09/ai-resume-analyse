import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { API_LIMITS } from 'shared';
import { ApiError } from './errorHandler.js';

function uploader(documents: boolean, fieldSize = 1024) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: API_LIMITS.MAX_FILE_SIZE, files: 1, fields: 3, fieldSize },
    fileFilter: (_req, file, cb) => {
      const pdf = file.mimetype === 'application/pdf' && /\.pdf$/i.test(file.originalname);
      const text =
        documents &&
        ['text/plain', 'text/markdown', 'application/octet-stream'].includes(file.mimetype) &&
        /\.(txt|md)$/i.test(file.originalname);
      if (!pdf && !text)
        return cb(
          new ApiError(415, documents ? 'Upload PDF, TXT or Markdown.' : 'Upload a PDF resume.'),
        );
      cb(null, true);
    },
  });
}
export const uploadResume = uploader(false);
export const uploadTrial = uploader(false, 40000);
export const uploadDocument = uploader(true);

export async function readFileText(file: Express.Multer.File, resume = false) {
  let text = '';
  try {
    if (file.mimetype === 'application/pdf') {
      if (file.buffer.subarray(0, 5).toString() !== '%PDF-') throw new Error();
      const parser = new PDFParse({ data: new Uint8Array(file.buffer), isEvalSupported: false });
      try {
        const max = resume ? API_LIMITS.MAX_RESUME_PAGES : 100;
        const result = await parser.getText({ first: max, pageJoiner: '' });
        if (result.total > max)
          throw new ApiError(413, 'Use a PDF with at most ' + max + ' pages.');
        text = result.text;
      } finally {
        await parser.destroy();
      }
    } else {
      text = new TextDecoder('utf-8', { fatal: true }).decode(file.buffer);
      if (text.includes('\u0000')) throw new Error();
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      422,
      'Cannot read this file. Use an unlocked PDF or a supported text document.',
    );
  }
  if (!text.trim())
    throw new ApiError(422, 'No text found. Use a searchable PDF with selectable text.');
  if (text.length > (resume ? 50000 : 500000))
    throw new ApiError(413, 'Document text is too long.');
  return text.trim();
}
