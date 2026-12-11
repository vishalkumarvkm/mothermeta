import type { ReactNode } from 'react';

export type AgentDef = {
  id: string;
  label: string;
  agentName: string;
  role: string;
  tagline: string;
  languages: string;
  icon: ReactNode;
  accentHex: string;
  voiceName: string;
  isPravakta?: boolean;
  systemInstruction: string;
  greeting?: string;
  voiceProvider?: 'gemini' | 'elevenlabs';
  elevenLabsVoiceId?: string;
  elevenLabsSpeed?: number;
  elevenLabsStability?: number;
  elevenLabsSimilarityBoost?: number;
  elevenLabsStyle?: number;
  elevenLabsModelId?: string;
};

