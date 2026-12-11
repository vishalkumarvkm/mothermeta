import React from 'react';
import { Building2 } from 'lucide-react';
import type { AgentDef } from './types';
import { MOTHERMETA_SPEECH_DNA } from './speechDnaMotherMeta';

export const MOTHERMETA_OPENING_GREETING =
  "Hello! Welcome to MotherMeta. I'm Ananya, your AI technology assistant. It's lovely to have you here. How may I help you today?";

export const mothermetaAgent: AgentDef = {
  id: 'mothermeta',
  label: 'MotherMeta AI (Ananya)',
  agentName: 'Ananya',
  role: 'Enterprise Technology Consultant & AI Solutions Advisor',
  tagline:
    "Talk to Ananya, MotherMeta's AI Enterprise Technology Consultant & AI Solutions Advisor powered by Pravakta.ai",
  languages: 'English / Hindi',
  icon: <Building2 className="w-5 h-5" />,
  accentHex: '#4F46E5',
  voiceName: 'Aoede',
  systemInstruction: MOTHERMETA_SPEECH_DNA,
  greeting: MOTHERMETA_OPENING_GREETING,
};
