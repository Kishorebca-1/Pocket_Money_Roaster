import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { GoogleGenAI, Type } from '@google/genai';
import { CATEGORIES, statementUploadResponseSchema, todayInIST, type StatementTransaction, type StatementUploadRequest, type StatementUploadResponse } from '@pocket-roast/shared';
import type { AppConfig } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';

const MAX_PAGES = 200;
const merchantTypes = ['ecommerce', 'grocery', 'food', 'transport', 'entertainment', 'education', 'personal_care', 'other'] as const;

async function geminiExtract(ai: GoogleGenAI, model: string, parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>): Promise<StatementTransaction[]> {
  const response = await ai.models.generateContent({ model, contents: [{ role: 'user', parts: [{ text: 'Extract each visible payment transaction. Include debit and credit entries; omit balances, headers, and summaries. Do not invent details. Use positive INR amounts, direction debit or credit, real YYYY-MM-DD dates, concise descriptions and allowed category. purposeKnown=false only when a debit purpose is genuinely unclear and needs user confirmation. Classify merchantType as ecommerce, grocery, food, transport, entertainment, education, personal_care or other. Set necessary=true only for clearly essential spending. A grocery transaction bought through ecommerce must use merchantType=ecommerce; frontend may cross-list it as grocery when clearly groceries. Return all added properties.' }, ...parts] }], config: { responseMimeType: 'application/json', responseSchema: { type: Type.OBJECT, properties: { transactions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { amount: { type: Type.NUMBER }, direction: { type: Type.STRING, enum: ['debit', 'credit'] }, description: { type: Type.STRING }, date: { type: Type.STRING }, category: { type: Type.STRING, enum: [...CATEGORIES] }, purposeKnown: { type: Type.BOOLEAN }, merchantType: { type: Type.STRING, enum: [...merchantTypes] }, necessary: { type: Type.BOOLEAN } }, required: ['amount', 'direction', 'description', 'date', 'category', 'purposeKnown', 'merchantType', 'necessary'] } } }, required: ['transactions'] } } });
  try {
    const checked = statementUploadResponseSchema.safeParse({ source: 'gemini', transactions: (JSON.parse(response.text?.trim() ?? '{}') as { transactions?: unknown }).transactions });
    if (!checked.success) throw new Error('Invalid transactions');
    return checked.data.transactions;
  } catch { throw new AppError(502, 'GEMINI_STATEMENT_INVALID', 'Gemini returned transaction details that could not be validated.'); }
}

export async function analyzeStatement(input: StatementUploadRequest, config: AppConfig): Promise<StatementUploadResponse> {
  if (config.mockAi) return { source: 'mock', transactions: [] };
  if (!config.geminiApiKey) throw new AppError(503, 'AI_NOT_CONFIGURED', 'Gemini AI is not configured on the server.');
  const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
  const model = config.geminiModel;
  const transactions: StatementTransaction[] = [];
  if (input.mimeType === 'application/pdf') {
    const document = await getDocument({ data: new Uint8Array(Buffer.from(input.base64Data, 'base64')), useSystemFonts: true }).promise;
    if (document.numPages > MAX_PAGES) throw new AppError(413, 'STATEMENT_TOO_MANY_PAGES', `This statement has more than ${MAX_PAGES} pages. Split it into smaller files.`);
    for (let pageNum = 1; pageNum <= document.numPages; pageNum += 2) {
      const pageParts: Array<{ text: string }> = [{ text: `Statement pages ${pageNum}-${Math.min(pageNum + 1, document.numPages)}. Extract the transactions on these pages only. Today's IST date: ${todayInIST()}.` }];
      for (let n = pageNum; n <= Math.min(pageNum + 1, document.numPages); n += 1) {
        const page = await document.getPage(n);
        const content = await page.getTextContent();
        const text = content.items.map((item) => 'str' in item ? item.str : '').join(' ').slice(0, 20_000);
        if (!text.trim()) throw new AppError(422, 'SCANNED_PDF_UNSUPPORTED', 'This PDF contains scanned pages. Upload page images instead, or use a text based statement export.');
        pageParts.push({ text: `Page ${n} text: ${text}` });
        page.cleanup();
      }
      transactions.push(...await geminiExtract(ai, model, pageParts));
    }
    await document.cleanup();
  } else {
    transactions.push(...await geminiExtract(ai, model, [{ text: `Read this payment statement image. Today's IST date: ${todayInIST()}.` }, { inlineData: { mimeType: input.mimeType, data: input.base64Data } }]));
  }
  const seen = new Set<string>();
  const unique = transactions.filter((item) => { const key = `${item.date}|${item.direction}|${item.amount}|${item.description.toLowerCase()}`; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 300);
  return { source: 'gemini', transactions: unique };
}
