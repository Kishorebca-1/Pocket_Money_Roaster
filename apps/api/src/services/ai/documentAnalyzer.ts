import { GoogleGenAI, Type } from '@google/genai';
import {
  CATEGORIES,
  todayInIST,
  type DocumentUploadRequest,
  type DocumentUploadResponse,
  type ExtractedDocumentItem,
} from '@pocket-roast/shared';
import { z } from 'zod';
import type { AppConfig } from '../../config/env.js';
import type { DataStore } from '../../database/types.js';
import { AppError } from '../../utils/errors.js';

const rawDocSchema = z.object({
  items: z
    .array(
      z.object({
        amount: z.number().finite().positive(),
        description: z.string().trim().min(1),
        category: z.string().optional(),
        date: z.string().optional(),
      }),
    )
    .default([]),
  roast: z.string().trim().min(1),
  saving_tip: z.string().trim().min(1),
});

const GEMINI_DOC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          description: { type: Type.STRING },
          category: { type: Type.STRING, enum: [...CATEGORIES] },
          date: { type: Type.STRING },
        },
        required: ['amount', 'description', 'category', 'date'],
      },
    },
    roast: { type: Type.STRING },
    saving_tip: { type: Type.STRING },
  },
  required: ['items', 'roast', 'saving_tip'],
};

function normalizeDate(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : fallback;
}

function normalizeCategory(raw: string | undefined): ExtractedDocumentItem['category'] {
  if (raw && (CATEGORIES as readonly string[]).includes(raw)) {
    return raw as ExtractedDocumentItem['category'];
  }
  return 'Other';
}

export async function analyzeUploadedDocument(
  input: DocumentUploadRequest,
  config: AppConfig,
  context: { user: { id: string } | null; store: DataStore | null },
): Promise<DocumentUploadResponse> {
  const today = todayInIST();
  let source: 'gemini' | 'mock' = 'mock';
  let items: ExtractedDocumentItem[] = [];
  let roast = '';
  let savingTip = '';

  if (config.mockAi) {
    source = 'mock';
    if (input.mimeType === 'application/pdf') {
      items = [
        { amount: 249, description: 'Swiggy order (from statement)', category: 'Food', date: today },
        { amount: 120, description: 'UPI Auto ride (from statement)', category: 'Transport', date: today },
        { amount: 499, description: 'Online shopping (from statement)', category: 'Shopping', date: today },
      ];
      roast = `Demo AI (mock): Your PDF "${input.fileName}" has 3 expenses totaling ₹868. Your UPI history is basically a food delivery sponsor.`;
      savingTip = 'Set a weekly UPI cap for food delivery so small orders do not quietly drain your allowance.';
    } else {
      items = [{ amount: 180, description: `Slip: ${input.fileName}`, category: 'Food', date: today }];
      roast = `Demo AI (mock): Spotted ₹180 on your slip "${input.fileName}". Another receipt, another reality check.`;
      savingTip = 'Keep a 24-hour rule on impulse snacks and coffee runs.';
    }
  } else if (!config.geminiApiKey) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'Gemini AI is not configured on the server.');
  } else {
    source = 'gemini';
    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const prompt = [
      `You are Pocket Roast AI (${input.roastMode} mode).`,
      `Today's date in Asia/Kolkata is ${today}.`,
      input.mimeType === 'application/pdf'
        ? 'Analyze this bank/UPI statement PDF. Extract all debit/expense transactions (ignore credits/deposits). For each expense, return amount (positive INR number), short description (merchant/purpose), category (one of: Food, Snacks, Transport, Entertainment, Shopping, Education, Personal Care, Other), and date (YYYY-MM-DD, fallback to today if unclear).'
        : 'Analyze this payment slip / receipt / handmade handwritten note image. Extract EVERY expense amount you see (even if no item name is written — use a short fallback description like "Slip item #1" and category "Other"). For each amount, return amount (positive INR number), short description, category (one of: Food, Snacks, Transport, Entertainment, Shopping, Education, Personal Care, Other), and date (use today\'s date YYYY-MM-DD unless a clear date is printed on the slip). If item names are missing, ask in the roast what they bought for each amount.',
      'Also write one playful, sharp roast about the spending and exactly one practical saving_tip.',
    ].join('\n');

    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            { inlineData: { data: input.base64Data, mimeType: input.mimeType } },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: GEMINI_DOC_SCHEMA,
      },
    });

    const rawText = response.text?.trim() ?? '';
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new AppError(502, 'AI_PARSE_ERROR', 'Could not parse document analysis from Gemini.');
    }

    const validated = rawDocSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AppError(502, 'AI_VALIDATION_ERROR', 'Document analysis returned an unexpected shape.');
    }

    items = validated.data.items.map((item) => ({
      amount: Math.round(item.amount * 100) / 100,
      description: item.description.slice(0, 120),
      category: normalizeCategory(item.category),
      date: input.mimeType === 'application/pdf' ? normalizeDate(item.date, today) : today,
    }));
    roast = validated.data.roast;
    savingTip = validated.data.saving_tip;
  }

  let saved = false;
  if (context.user && context.store && items.length > 0) {
    for (const item of items) {
      await context.store.expenses.create(context.user.id, item, 'chat');
    }
    saved = true;
  }

  return {
    source,
    items,
    saved,
    roast,
    saving_tip: savingTip,
  };
}
