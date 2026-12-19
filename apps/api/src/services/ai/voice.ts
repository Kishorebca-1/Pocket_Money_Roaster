import type { FamilyPersona, RoastMode, RoastVoiceRequest } from '@pocket-roast/shared';
import type { AppConfig } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';

interface VoiceProfile {
  voiceId: string;
  voiceSettings: {
    stability: number;
    similarity_boost: number;
    style: number;
  };
}

const PERSONA_VOICE_PROFILES: Record<FamilyPersona, VoiceProfile> = {
  // Warm female voice for Mom
  mom: {
    voiceId: 'pFZP5JQG7iQjIQuC4Bku',
    voiceSettings: { stability: 0.58, similarity_boost: 0.8, style: 0.35 },
  },
  // Authoritative male voice for Dad
  dad: {
    voiceId: 'nPczCjzI2devNBz1zQrb',
    voiceSettings: { stability: 0.65, similarity_boost: 0.8, style: 0.3 },
  },
  // Casual younger voice for Elder Sibling
  sibling: {
    voiceId: 'TX3LPaxmHKxFdv7VOQHJ',
    voiceSettings: { stability: 0.45, similarity_boost: 0.75, style: 0.5 },
  },
};

const HINDI_INTENSITY_VOICES: Record<RoastMode, VoiceProfile> = {
  friendly: {
    voiceId: 'pNInz6obpgDQGcFmaJgB',
    voiceSettings: { stability: 0.58, similarity_boost: 0.78, style: 0.3 },
  },
  savage: {
    voiceId: 'N2lVS1w4EtoT3dr4eOWO',
    voiceSettings: { stability: 0.4, similarity_boost: 0.8, style: 0.55 },
  },
  ultra_savage: {
    voiceId: 'ErXwobaYiN019PkySvjV',
    voiceSettings: { stability: 0.28, similarity_boost: 0.85, style: 0.8 },
  },
};

const DEFAULT_INTENSITY_VOICES: Record<RoastMode, { voiceId?: string; settings: VoiceProfile['voiceSettings'] }> = {
  friendly: {
    settings: { stability: 0.6, similarity_boost: 0.75, style: 0.25 },
  },
  savage: {
    voiceId: 'N2lVS1w4EtoT3dr4eOWO',
    settings: { stability: 0.4, similarity_boost: 0.8, style: 0.55 },
  },
  ultra_savage: {
    voiceId: 'VR6AewLTigWG4xSOukaG',
    settings: { stability: 0.28, similarity_boost: 0.85, style: 0.8 },
  },
};

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

function isHindiText(request: RoastVoiceRequest): boolean {
  const lang = request.language?.toLowerCase();
  if (lang === 'hindi' || lang === 'hinglish') return true;
  return DEVANAGARI_REGEX.test(request.text);
}

export function resolveVoiceProfile(request: RoastVoiceRequest, config: AppConfig): VoiceProfile {
  if (request.persona) {
    return PERSONA_VOICE_PROFILES[request.persona];
  }

  const intensity: RoastMode = request.intensity ?? 'savage';

  if (isHindiText(request)) {
    return HINDI_INTENSITY_VOICES[intensity];
  }

  const preset = DEFAULT_INTENSITY_VOICES[intensity];
  return {
    voiceId: preset.voiceId ?? config.elevenLabsVoiceId,
    voiceSettings: preset.settings,
  };
}

export async function synthesizeRoastVoice(request: RoastVoiceRequest, config: AppConfig): Promise<Buffer> {
  if (!config.elevenLabsApiKey) {
    throw new AppError(503, 'VOICE_NOT_CONFIGURED', 'ElevenLabs voice is not configured on the server.');
  }

  const profile = resolveVoiceProfile(request, config);
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(profile.voiceId)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': config.elevenLabsApiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: request.text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: profile.voiceSettings,
    }),
  });

  if (!response.ok) {
    throw new AppError(502, 'VOICE_PROVIDER_ERROR', 'Could not generate roast voice right now.');
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
