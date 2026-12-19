import type {
  AiExpenseAnalysis,
  AiExpenseRequestParsed,
  AiRoastRequestParsed,
  DetectedLanguage,
  RoastMode,
} from '@pocket-roast/shared';

export interface RoastResult {
  roast: string;
  saving_tip: string;
  detected_language: DetectedLanguage;
  roast_mode: RoastMode;
}

export interface AiProvider {
  readonly source: 'gemini' | 'mock';
  analyzeExpense(input: AiExpenseRequestParsed): Promise<AiExpenseAnalysis>;
  roastExpense(input: AiRoastRequestParsed): Promise<RoastResult>;
}
