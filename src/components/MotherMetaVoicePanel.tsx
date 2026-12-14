"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, ShieldCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI, Modality, Type as SchemaType } from "@google/genai";
import { mothermetaAgent } from '@/lib/agents/mothermeta';

export type VoiceState = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

function parseSpokenPhoneNumber(phone: string): string {
  if (!phone) return "";

  const words = phone.toLowerCase()
    .replace(/[-\(\)\+]/g, ' ')
    .split(/\s+/);

  const wordToDigit: { [key: string]: string } = {
    'zero': '0', 'one': '1', 'two': '2', 'to': '2', 'too': '2',
    'three': '3', 'four': '4', 'for': '4', 'five': '5', 'six': '6',
    'seven': '7', 'eight': '8', 'ate': '8', 'nine': '9', 'oh': '0', 'o': '0'
  };

  let result = "";
  let doubleNext = false;
  let tripleNext = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i].trim();
    if (!word) continue;

    if (word === 'double' || word === 'duble') {
      doubleNext = true;
      continue;
    }
    if (word === 'triple' || word === 'tripple') {
      tripleNext = true;
      continue;
    }

    let digitStr = "";
    if (wordToDigit[word] !== undefined) {
      digitStr = wordToDigit[word];
    } else {
      digitStr = word.replace(/\D/g, '');
    }

    if (digitStr) {
      if (digitStr.length === 1) {
        if (doubleNext) {
          result += digitStr + digitStr;
          doubleNext = false;
        } else if (tripleNext) {
          result += digitStr + digitStr + digitStr;
          tripleNext = false;
        } else {
          result += digitStr;
        }
      } else {
        if (doubleNext) {
          result += digitStr[0] + digitStr;
          doubleNext = false;
        } else if (tripleNext) {
          result += digitStr[0] + digitStr[0] + digitStr;
          tripleNext = false;
        } else {
          result += digitStr;
        }
      }
    }
  }

  return result;
}

function getApiUrl(path: string): string {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/mothermeta')) {
    return `/mothermeta${path}`;
  }
  return path;
}

const GEMINI_LIVE_MODEL = "gemini-3.1-flash-live-preview";
const OUTPUT_SAMPLE_RATE = 24000;
const INPUT_SAMPLE_RATE = 16000;

function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true;
  return false;
}

function resampleAudio(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const newLength = Math.round(input.length / ratio);
  const output = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const srcIndex = i * ratio;
    const srcIndexFloor = Math.floor(srcIndex);
    const srcIndexCeil = Math.min(srcIndexFloor + 1, input.length - 1);
    const frac = srcIndex - srcIndexFloor;
    output[i] = input[srcIndexFloor] * (1 - frac) + input[srcIndexCeil] * frac;
  }
  return output;
}

function resampleInt16(input: Float32Array, fromRate: number, toRate: number): Int16Array {
  const resampled = resampleAudio(input, fromRate, toRate);
  const pcm16 = new Int16Array(resampled.length);
  for (let i = 0; i < resampled.length; i++) {
    pcm16[i] = Math.max(-1, Math.min(1, resampled[i])) * 0x7fff;
  }
  return pcm16;
}

interface MotherMetaVoicePanelProps {
  isOpen: boolean;
  onClose: () => void;
  embedded?: boolean;
}

export default function MotherMetaVoicePanel({ isOpen, onClose, embedded = false }: MotherMetaVoicePanelProps) {
  const [state, setState] = useState<VoiceState>('idle');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [audioSuspended, setAudioSuspended] = useState(false);

  const wakeLockRef = useRef<any>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const sessionRef = useRef<any>(null);
  const scheduledEndRef = useRef(0);
  const connectingRef = useRef(false);
  const activeConnectionIdRef = useRef(0);
  const processedToolCallsRef = useRef<Set<string>>(new Set());

  const sessionIdRef = useRef<string | null>(null);
  const segmentsRef = useRef<Array<{ speaker: 'User' | 'Agent'; text: string; timestamp: number }>>([]);
  const leadInfoRef = useRef<{ name?: string; email?: string; phone?: string; industry?: string; notes?: string } | null>(null);
  const sessionStartTimeRef = useRef<number | null>(null);

  const actualPlaybackRateRef = useRef<number>(OUTPUT_SAMPLE_RATE);
  const actualMicRateRef = useRef<number>(INPUT_SAMPLE_RATE);

  const audioVolumeRef = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (actionToast) {
      const timer = setTimeout(() => setActionToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [actionToast]);

  const requestWakeLock = useCallback(async () => {
    try {
      if ('wakeLock' in navigator) {
        if (!wakeLockRef.current || wakeLockRef.current.released) {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        }
      }
    } catch (_) {}
  }, []);

  const releaseWakeLock = useCallback(async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch (_) {}
  }, []);

  const ensurePlaybackCtx = async () => {
    if (!playbackCtxRef.current) {
      const primed = (window as any).__primedAudioContext;
      if (primed && primed.state !== 'closed') {
        playbackCtxRef.current = primed;
        delete (window as any).__primedAudioContext;
      } else {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        const isIOS = isIOSDevice();
        playbackCtxRef.current = isIOS
          ? new AudioCtxClass()
          : new AudioCtxClass({ sampleRate: OUTPUT_SAMPLE_RATE });
      }
      actualPlaybackRateRef.current = playbackCtxRef.current!.sampleRate;
    }
    if (playbackCtxRef.current!.state === 'suspended') {
      setAudioSuspended(true);
      await Promise.race([
        playbackCtxRef.current!.resume().then(() => setAudioSuspended(false)).catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 250)),
      ]);
    } else {
      setAudioSuspended(false);
    }
    return playbackCtxRef.current!;
  };

  const scheduleAudioChunk = useCallback(async (base64Data: string) => {
    try {
      const ctx = await ensurePlaybackCtx();
      const binary = atob(base64Data);
      const bytes = Uint8Array.from({ length: binary.length }, (_, i) => binary.charCodeAt(i));
      const pcm16 = new Int16Array(bytes.buffer);
      const float32 = Float32Array.from(pcm16, s => s / 32768.0);

      let sum = 0;
      for (let i = 0; i < float32.length; i++) sum += float32[i] * float32[i];
      audioVolumeRef.current = Math.sqrt(sum / float32.length);

      const actualRate = actualPlaybackRateRef.current;
      const samples = actualRate !== OUTPUT_SAMPLE_RATE
        ? resampleAudio(float32, OUTPUT_SAMPLE_RATE, actualRate)
        : float32;

      const audioBuffer = ctx.createBuffer(1, samples.length, actualRate);
      audioBuffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const now = ctx.currentTime;
      const startTime = Math.max(now + 0.02, scheduledEndRef.current);
      source.start(startTime);
      scheduledEndRef.current = startTime + audioBuffer.duration;

      source.onended = () => {
        if (ctx.currentTime >= scheduledEndRef.current - 0.05) {
          audioVolumeRef.current = 0;
          setState(prev => (prev === 'speaking' ? 'listening' : prev));
        }
      };
    } catch (e) {
      console.error('Audio playback error:', e);
    }
  }, []);

  const clearAudio = useCallback(() => {
    scheduledEndRef.current = 0;
    audioVolumeRef.current = 0;
  }, []);

  const logSegment = useCallback((speaker: 'User' | 'Agent', text: string) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return;
    const segments = segmentsRef.current;
    const last = segments[segments.length - 1];
    if (last && last.speaker === speaker) {
      last.text += text;
    } else {
      segments.push({ speaker, text, timestamp: Date.now() });
    }
  }, []);

  const saveTranscriptToBackend = useCallback(() => {
    const sessionId = sessionIdRef.current;
    const segments = segmentsRef.current;
    const startTime = sessionStartTimeRef.current;
    if (!sessionId || segments.length === 0) return;

    const endTime = Date.now();
    const durationSecs = startTime ? (endTime - startTime) / 1000 : 0;

    fetch(getApiUrl('/api/web-transcript'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId,
        agent_id: mothermetaAgent.id,
        agent_name: mothermetaAgent.agentName,
        industry: mothermetaAgent.role,
        language: mothermetaAgent.languages,
        segments: segments.map(s => ({
          speaker: s.speaker,
          text: s.text,
          timestamp: s.timestamp,
        })),
        started_at: startTime,
        ended_at: endTime,
        duration_secs: durationSecs,
        lead_info: leadInfoRef.current || undefined,
        source_url: typeof window !== 'undefined' ? window.location.href : undefined,
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      }),
    }).catch(() => {});
  }, []);

  const teardown = useCallback(() => {
    activeConnectionIdRef.current++;
    processedToolCallsRef.current.clear();

    saveTranscriptToBackend();
    clearAudio();

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    if (micProcessorRef.current) {
      try { micProcessorRef.current.disconnect(); } catch (_) {}
      micProcessorRef.current = null;
    }
    if (micCtxRef.current) {
      try { micCtxRef.current.close(); } catch (_) {}
      micCtxRef.current = null;
    }
    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch (_) {}
      sessionRef.current = null;
    }

    leadInfoRef.current = null;
    sessionStartTimeRef.current = null;
    connectingRef.current = false;
    setState('idle');
    setConnectionError(null);
    releaseWakeLock();
  }, [clearAudio, saveTranscriptToBackend, releaseWakeLock]);

  const startMic = async () => {
    try {
      let stream = micStreamRef.current;
      if (!stream) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false
        });
        micStreamRef.current = stream;
      }

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const isIOS = isIOSDevice();
      const micCtx = isIOS
        ? new AudioCtx()
        : new AudioCtx({ sampleRate: INPUT_SAMPLE_RATE });
      micCtxRef.current = micCtx;
      actualMicRateRef.current = micCtx.sampleRate;
      if (micCtx.state === 'suspended') await micCtx.resume();

      const source = micCtx.createMediaStreamSource(stream);
      const processor = micCtx.createScriptProcessor(4096, 1, 1);
      micProcessorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (!sessionRef.current) return;
        const inputData = e.inputBuffer.getChannelData(0);

        let sum = 0;
        for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
        const rms = Math.sqrt(sum / inputData.length);

        const isAgentSpeaking = playbackCtxRef.current
          ? playbackCtxRef.current.currentTime < scheduledEndRef.current
          : false;

        if (!isAgentSpeaking) {
          audioVolumeRef.current = Math.min(1.0, rms * 5.0);
        }

        if (isAgentSpeaking && rms < 0.022) {
          return;
        }

        const actualRate = actualMicRateRef.current;
        const pcm16 = actualRate !== INPUT_SAMPLE_RATE
          ? resampleInt16(inputData, actualRate, INPUT_SAMPLE_RATE)
          : (() => {
              const out = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) {
                out[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7fff;
              }
              return out;
            })();

        const u8 = new Uint8Array(pcm16.buffer);
        const CHUNK_SIZE = 8192;
        let binary = '';
        for (let i = 0; i < u8.length; i += CHUNK_SIZE) {
          const slice = u8.subarray(i, Math.min(i + CHUNK_SIZE, u8.length));
          binary += String.fromCharCode.apply(null, Array.from(slice));
        }
        const base64 = btoa(binary);

        try {
          sessionRef.current?.sendRealtimeInput({
            audio: { data: base64, mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}` },
          });
        } catch (_) {}
      };

      source.connect(processor);
      processor.connect(micCtx.destination);
    } catch (err: any) {
      console.error('Mic access denied:', err);
      setState('error');
      setConnectionError('Microphone access denied. Please allow microphone permissions.');
      teardown();
    }
  };

  const startConnection = useCallback(async () => {
    const connectionId = ++activeConnectionIdRef.current;
    if (connectingRef.current) return;
    connectingRef.current = true;

    setState('connecting');
    setConnectionError(null);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone API unavailable');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
      micStreamRef.current = stream;
    } catch (err: any) {
      setState('error');
      setConnectionError('Microphone permission is required. Tap below to allow microphone access.');
      connectingRef.current = false;
      return;
    }

    try { await ensurePlaybackCtx(); } catch (_) {}

    let sessionToken: string;
    try {
      const response = await fetch(getApiUrl('/api/voice/token'));
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      sessionToken = data.token;
    } catch (err: any) {
      setState('error');
      setConnectionError('Secure session initialization failed.');
      connectingRef.current = false;
      return;
    }

    try {
      if (connectionId !== activeConnectionIdRef.current) return;

      const ai = new GoogleGenAI({
        apiKey: sessionToken,
        httpOptions: { apiVersion: 'v1alpha' } as any
      });

      const sessionPromise = ai.live.connect({
        model: GEMINI_LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: mothermetaAgent.voiceName } },
          },
          systemInstruction: {
            parts: [{ text: mothermetaAgent.systemInstruction }]
          },
          tools: [{
            functionDeclarations: [
              {
                name: "capture_lead_and_send_email",
                description: "Captures a qualified MotherMeta business lead and sends an enquiry email to the team.",
                parameters: {
                  type: SchemaType.OBJECT,
                  properties: {
                    name: { type: SchemaType.STRING, description: "Full name of the visitor." },
                    email: { type: SchemaType.STRING, description: "Verified business email address of the visitor." },
                    phone: { type: SchemaType.STRING, description: "Mobile number including country code if applicable." },
                    company: { type: SchemaType.STRING, description: "Company or organization name." },
                    city: { type: SchemaType.STRING, description: "City of the visitor." },
                    country: { type: SchemaType.STRING, description: "Country of the visitor." },
                    requirement: { type: SchemaType.STRING, description: "Concise summary of the business requirement." },
                    product_or_service: { type: SchemaType.STRING, description: "Relevant MotherMeta or Pravakta.ai product or service." },
                    preferred_date: { type: SchemaType.STRING, description: "Preferred date for a callback." },
                    preferred_time: { type: SchemaType.STRING, description: "Preferred time (and timezone if outside India) for a callback." },
                    notes: { type: SchemaType.STRING, description: "Any additional context or notes." }
                  },
                  required: ["name", "email", "phone"]
                }
              }
            ]
          }],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            if (connectionId !== activeConnectionIdRef.current) {
              teardown();
              return;
            }
            setState('listening');
            connectingRef.current = false;
            requestWakeLock();

            const sessionId = `mothermeta-live-${Date.now()}`;
            sessionIdRef.current = sessionId;
            segmentsRef.current = [];
            leadInfoRef.current = null;
            sessionStartTimeRef.current = Date.now();

            sessionPromise.then(session => {
              if (connectionId !== activeConnectionIdRef.current) return;
              sessionRef.current = session;

              const greetingText = `User connected. Speak in a warm, natural Indian female voice and Indian English accent (never American or British). Greet the visitor warmly as Ananya, MotherMeta's AI Enterprise Technology Consultant & AI Solutions Advisor. Opening greeting: "${mothermetaAgent.greeting}". Keep it natural, welcoming, and concise.`;
              try {
                session.sendRealtimeInput({ text: greetingText });
              } catch (e) {
                console.error("Greeting trigger failed", e);
              }
              startMic();
            });
          },

          onmessage: async (msg: any) => {
            if (connectionId !== activeConnectionIdRef.current) return;

            const functionCalls =
              msg.toolCall?.functionCalls ||
              msg.serverContent?.modelTurn?.parts?.filter((p: any) => p.functionCall).map((p: any) => p.functionCall) ||
              [];

            for (const call of functionCalls) {
              const callId = call.id || call.name;
              if (processedToolCallsRef.current.has(callId)) continue;

              if (call.name === "capture_lead_and_send_email") {
                processedToolCallsRef.current.add(callId);
                const {
                  name,
                  email,
                  phone,
                  company,
                  city,
                  country,
                  requirement,
                  product_or_service,
                  preferred_date,
                  preferred_time,
                  notes
                } = call.args || {};

                const cleanedEmail = (email || '').replace(/^mailto:/i, '').trim();
                const cleanedPhone = parseSpokenPhoneNumber(phone || '');

                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                const isEmailValid = emailRegex.test(cleanedEmail);

                let finalPhone = cleanedPhone;
                let isPhoneValid = false;
                if (cleanedPhone.length === 10) {
                  isPhoneValid = true;
                } else if (cleanedPhone.length === 12 && cleanedPhone.startsWith('91')) {
                  finalPhone = cleanedPhone.substring(2);
                  isPhoneValid = true;
                } else if (cleanedPhone.length === 11 && cleanedPhone.startsWith('0')) {
                  finalPhone = cleanedPhone.substring(1);
                  isPhoneValid = true;
                } else if (cleanedPhone.length >= 7 && cleanedPhone.length <= 15) {
                  isPhoneValid = true;
                }

                if (!isEmailValid || !isPhoneValid) {
                  const errorMsg = !isEmailValid
                    ? "Invalid email format. Please repeat the email back to the visitor and confirm the exact spelling."
                    : "Invalid phone number. Please ask the visitor to confirm their valid contact number.";
                  sessionRef.current?.sendToolResponse({
                    functionResponses: [{
                      id: call.id,
                      name: "capture_lead_and_send_email",
                      response: { success: false, error: errorMsg }
                    }]
                  });
                  continue;
                }

                leadInfoRef.current = {
                  name,
                  email: cleanedEmail,
                  phone: finalPhone,
                  industry: product_or_service || 'Enterprise Technology',
                  notes: requirement || notes
                };

                try {
                  const names = (name || 'Visitor').trim().split(/\s+/);
                  const firstName = names[0];
                  const lastName = names.length > 1 ? names.slice(1).join(" ") : "";

                  const res = await fetch(getApiUrl("/api/contact"), {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      firstName,
                      lastName,
                      email: cleanedEmail,
                      phone: finalPhone,
                      companyName: company || "Not Specified",
                      city: city || "",
                      country: country || "",
                      industry: product_or_service || "Enterprise Technology",
                      productOrService: product_or_service || "",
                      requirement: requirement || "",
                      preferredDate: preferred_date || "",
                      preferredTime: preferred_time || "",
                      jobTitle: "Website Visitor",
                      monthlyVolume: "Not Specified",
                      teamSize: "Not Specified",
                      useCases: [product_or_service || "Enterprise Technology Consulting"],
                      deploymentModel: "Cloud / On-Premise",
                      languages: "English / Hindi",
                      timeline: preferred_date ? `${preferred_date} ${preferred_time || ''}`.trim() : "Callback Requested",
                      additionalInfo: notes || requirement || "Captured via Ananya (MotherMeta AI) voice assistant.",
                      sourceAgent: "mothermeta"
                    })
                  });

                  const data = await res.json();
                  if (res.ok && data.success) {
                    setActionToast(`Lead captured & emailed for ${name}`);
                    sessionRef.current?.sendToolResponse({
                      functionResponses: [{
                        id: call.id,
                        name: "capture_lead_and_send_email",
                        response: { success: true, message: "Lead captured and emailed to the MotherMeta team." }
                      }]
                    });
                  } else {
                    sessionRef.current?.sendToolResponse({
                      functionResponses: [{
                        id: call.id,
                        name: "capture_lead_and_send_email",
                        response: { success: false, error: "Could not deliver lead email right now. Please inform the visitor their details were noted." }
                      }]
                    });
                  }
                } catch (err) {
                  sessionRef.current?.sendToolResponse({
                    functionResponses: [{
                      id: call.id,
                      name: "capture_lead_and_send_email",
                      response: { success: false, error: "System registration failed. Please ask the visitor to try again later." }
                    }]
                  });
                }
              }
            }

            const audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audio) {
              setState('speaking');
              scheduleAudioChunk(audio);
            }

            if (msg.serverContent?.interrupted) {
              clearAudio();
              setState('listening');
            }

            const inputTranscript = msg.serverContent?.inputTranscription?.text;
            if (inputTranscript) {
              logSegment('User', inputTranscript);
            }

            const outputTranscript = msg.serverContent?.outputTranscription?.text;
            if (outputTranscript) {
              logSegment('Agent', outputTranscript);
            }
          },

          onerror: (err: any) => {
            console.error('[MotherMetaVoicePanel] Gemini Live error:', err);
            setState('error');
            setConnectionError('Voice connection interrupted. Please try again.');
          },

          onclose: (event: any) => {
            console.log('[MotherMetaVoicePanel] WebSocket closed:', event?.code, event?.reason);
            sessionRef.current = null;
            if (connectionId === activeConnectionIdRef.current) {
              teardown();
            }
          }
        }
      });
    } catch (err: any) {
      console.error('[MotherMetaVoicePanel] Connection setup error:', err);
      setState('error');
      setConnectionError('Unable to initialize voice connection.');
      connectingRef.current = false;
    }
  }, [clearAudio, logSegment, requestWakeLock, scheduleAudioChunk, teardown]);

  useEffect(() => {
    if (isOpen) {
      startConnection();
    } else {
      teardown();
    }
    return () => {
      teardown();
    };
  }, [isOpen]);

  // Waveform animation loop
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const logicalWidth = 380;
    const logicalHeight = 100;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = logicalWidth * dpr;
    canvas.height = logicalHeight * dpr;

    let animId: number;
    let phase = 0;
    let currentAmp = 2;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const currentState = stateRef.current;
      const volume = audioVolumeRef.current;

      const rawTargetAmp =
        currentState === 'speaking'
          ? Math.max(12, volume * 140)
          : currentState === 'listening'
            ? Math.max(4, volume * 80)
            : 2;
      const targetAmp = Math.min(logicalHeight * 0.42, rawTargetAmp);

      // Smooth amplitude transitions to prevent jitter/vibration on sudden volume changes
      const smoothFactor = 1 - Math.exp(-14 * dt);
      currentAmp += (targetAmp - currentAmp) * smoothFactor;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);

      ctx.beginPath();
      ctx.strokeStyle =
        currentState === 'speaking'
          ? '#4F46E5'
          : currentState === 'listening'
            ? '#10B981'
            : '#94A3B8';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let x = 0; x <= logicalWidth; x += 2) {
        const normX = (x / logicalWidth) * Math.PI * 2;
        const envelope = Math.sin((x / logicalWidth) * Math.PI);
        const y = logicalHeight / 2 + Math.sin(normX * 2.5 + phase) * currentAmp * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const phaseSpeed = currentState === 'speaking' ? 5.2 : currentState === 'listening' ? 3.8 : 2.2;
      phase = (phase + phaseSpeed * dt) % (Math.PI * 2);
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      onPointerDown={() => {
        if (playbackCtxRef.current?.state === 'suspended') {
          playbackCtxRef.current.resume().then(() => setAudioSuspended(false)).catch(() => {});
        }
      }}
      className={
        embedded
          ? "fixed inset-0 z-50 flex items-center justify-center bg-white"
          : "fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
      }
    >
      <motion.div
        initial={{ opacity: 0, scale: embedded ? 1 : 0.98, y: embedded ? 0 : 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: embedded ? 1 : 0.98, y: embedded ? 0 : 15 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className={
          embedded
            ? "w-full h-full bg-white overflow-hidden flex flex-col justify-between"
            : "w-full h-full min-h-[100dvh] sm:min-h-0 sm:h-auto sm:max-w-lg bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-slate-200 overflow-hidden flex flex-col justify-between"
        }
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
              <img
                src="https://mothermeta.com/wp-content/themes/mothermeta-theme/assets/img/logo.png"
                alt="MotherMeta"
                className="h-6 w-auto object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">Ananya</h3>
                <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
                  MotherMeta AI
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">Enterprise Technology Consultant • Pravakta.ai</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {/* Action Toast notification */}
        <AnimatePresence>
          {actionToast && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mx-4 mt-3 bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-2 font-medium"
            >
              <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>{actionToast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Visualizer and Status Display */}
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
          <div className="mb-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            <span className={`w-2 h-2 rounded-full ${
              state === 'listening' ? 'bg-emerald-500 animate-pulse' :
              state === 'speaking' ? 'bg-indigo-500 animate-pulse' :
              state === 'connecting' ? 'bg-amber-500 animate-pulse' :
              state === 'error' ? 'bg-rose-500' : 'bg-slate-400'
            }`} />
            <span className="capitalize">
              {state === 'listening' ? 'Listening to you...' :
               state === 'speaking' ? 'Ananya is speaking...' :
               state === 'connecting' ? 'Connecting to MotherMeta AI...' :
               state === 'error' ? 'Connection Error' : 'Ready'}
            </span>
          </div>

          <div className="w-full max-w-sm h-32 sm:h-24 flex items-center justify-center mb-6 sm:mb-4 bg-slate-50 rounded-2xl border border-slate-100 p-2">
            <canvas ref={canvasRef} width={380} height={100} className="w-full h-full" />
          </div>

          <div className="text-center px-3 py-1 min-h-[32px] flex items-center justify-center">
            {state === 'connecting' && (
              <p className="text-xs sm:text-sm font-medium text-indigo-600 animate-pulse">Connecting to MotherMeta AI...</p>
            )}
            {state === 'listening' && (
              <p className="text-xs sm:text-sm font-medium text-slate-600">Listening... Speak now in English or Hindi</p>
            )}
            {state === 'speaking' && (
              <p className="text-xs sm:text-sm font-medium text-indigo-600">Ananya is speaking...</p>
            )}
            {state === 'idle' && (
              <p className="text-xs text-slate-400">Ready</p>
            )}
          </div>

          {audioSuspended && (state === 'listening' || state === 'speaking') && (
            <button
              type="button"
              onClick={() => {
                playbackCtxRef.current?.resume().then(() => setAudioSuspended(false)).catch(() => {});
              }}
              className="mt-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-sm transition-all cursor-pointer"
            >
              Tap to Enable Speaker Audio
            </button>
          )}

          {connectionError && (
            <div className="mt-3 flex flex-col items-center gap-3">
              <div className="text-xs text-rose-600 bg-rose-50 px-3 py-2 rounded-lg border border-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{connectionError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
                    const ctx = new AudioCtxClass({ latencyHint: 'playback' });
                    ctx.resume().catch(() => {});
                    (window as any).__primedAudioContext = ctx;
                  } catch (_) {}
                  startConnection();
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-5 py-2.5 rounded-full shadow-md transition-all cursor-pointer"
              >
                Allow Microphone &amp; Connect
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 sm:py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Powered by Pravakta.ai</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
