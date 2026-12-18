import { readFileText } from '../../middleware/upload.js';
import { generate, line } from '../../utils/ai.js';
import { z } from 'zod';
import { ApiError } from '../../middleware/errorHandler.js';
import { RAGDocument, RAGQuery } from './model.js';

class RAGService {
  async uploadDocument(
    userId: string,
    file: Express.Multer.File,
    category: import('./model.js').IRAGDocumentDoc['category'],
    tags: string[] = [],
  ) {
    const extractedText = await readFileText(file);
    // Simple chunking strategy (approx 500 words per chunk)
    const words = extractedText.split(/\s+/);
    const chunks: { index: number; text: string }[] = [];
    const CHUNK_SIZE = 500;

    for (let i = 0; i < words.length; i += CHUNK_SIZE) {
      chunks.push({
        index: i / CHUNK_SIZE,
        text: words.slice(i, i + CHUNK_SIZE).join(' '),
      });
    }

    const doc = await RAGDocument.create({
      userId,
      title: file.originalname.replace(/\.[^.]+$/, '') || 'Document',
      originalFileName: file.originalname,
      fileType:
        file.mimetype === 'application/pdf'
          ? 'pdf'
          : /\.md$/i.test(file.originalname)
            ? 'md'
            : 'txt',
      fileBuffer: file.buffer,
      chunks,
      status: 'ready',
      category,
      tags,
    });

    return doc;
  }

  async askQuestion(userId: string, question: string) {
    const docs = await RAGDocument.find({ userId, status: 'ready' }).select('title chunks').lean();
    const words = new Set(question.toLowerCase().match(/[\p{L}\d+#]{3,}/gu) || []);
    const chunks = docs
      .flatMap((doc) =>
        doc.chunks.map((chunk) => {
          const text = chunk.text.toLowerCase();
          const hits = [...words].filter((word) => text.includes(word)).length;
          return {
            documentId: doc._id,
            documentTitle: doc.title,
            chunkText: chunk.text.slice(0, 3500),
            relevanceScore: hits / Math.max(words.size, 1),
          };
        }),
      )
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, 6);
    const context = chunks.map((chunk, i) => ({ id: i + 1, text: chunk.chunkText }));
    const result = await generate(
      context.length
        ? 'Answer the career question only from the numbered extracts. Use inline [1] style references and return the corresponding source IDs. If unknown explain that the sources lack evidence.'
        : 'Give general career guidance. Leave citations empty.',
      { question, context },
      z.object({
        answer: line,
        citations: z.array(z.number().int().min(1).max(Math.max(1, chunks.length))).max(6),
      }),
    );
    const sources = [...new Set(result.citations)].flatMap((citation) => {
      const c = chunks[citation - 1];
      return c ? [{ ...c, citation, chunkText: c.chunkText.slice(0, 300) }] : [];
    });
    if (sources.length !== new Set(result.citations).size)
      throw new ApiError(502, 'Invalid source reference. Please retry.');
    return RAGQuery.create({ userId, question, answer: result.answer, sources });
  }

  async getDocuments(userId: string) {
    return RAGDocument.find({ userId })
      .select('-fileBuffer -chunks')
      .sort({ createdAt: -1 })
      .lean();
  }

  async deleteDocument(userId: string, docId: string) {
    const doc = await RAGDocument.findOneAndDelete({ _id: docId, userId });
    if (!doc) throw new ApiError(404, 'Document not found');
    return { message: 'Document deleted' };
  }

  async getQueryHistory(userId: string) {
    return RAGQuery.find({ userId }).sort({ createdAt: -1 }).lean();
  }
}

export const ragService = new RAGService();
