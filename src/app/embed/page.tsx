"use client";

import React, { useState } from "react";
import { Play, X, Sparkles } from "lucide-react";
import MotherMetaVoicePanel from "@/components/MotherMetaVoicePanel";

export default function EmbedVoicePage() {
  const [isOpen, setIsOpen] = useState(false);

  const handleCloseWidget = () => {
    setIsOpen(false);
    if (typeof window !== "undefined" && window.parent !== window) {
      window.parent.postMessage({ type: "MOTHERMETA_WIDGET_CLOSE" }, "*");
    }
  };

  const handleStartCall = async () => {
    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtxClass({ latencyHint: "playback" });
      await ctx.resume();
      (window as any).__primedAudioContext = ctx;
    } catch (e) {
      console.warn("[MotherMeta] Failed to prime AudioContext:", e);
    }
    setIsOpen(true);
  };

  return (
    <div className="w-full h-screen h-[100dvh] bg-white flex flex-col justify-between overflow-hidden select-none">
      {/* Compact Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src="https://mothermeta.com/wp-content/themes/mothermeta-theme/assets/img/logo.png"
            alt="MotherMeta"
            className="h-7 w-auto object-contain"
          />
          <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
            AI Assistant
          </span>
        </div>
        <button
          onClick={handleCloseWidget}
          aria-label="Close MotherMeta AI"
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Welcome Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="bg-white px-5 py-3 rounded-2xl shadow-sm border border-slate-200/80 flex items-center justify-center mb-5">
          <img
            src="https://mothermeta.com/wp-content/themes/mothermeta-theme/assets/img/logo.png"
            alt="MotherMeta"
            className="h-9 w-auto object-contain"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold border border-indigo-100 mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ananya • Enterprise AI Consultant</span>
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mb-2.5">
          Welcome to MotherMeta AI
        </h1>

        <p className="text-xs sm:text-sm text-slate-500 mb-7 leading-relaxed max-w-xs">
          Speak with Ananya in English or Hindi about ERP implementation, AI automation, custom software, cybersecurity, and Pravakta.ai voice solutions.
        </p>

        <button
          onClick={handleStartCall}
          className="w-full max-w-xs bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3.5 rounded-full shadow-md hover:shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2.5 cursor-pointer touch-manipulation"
        >
          <Play size={15} fill="currentColor" className="text-white" />
          <span className="text-sm font-semibold tracking-wide">Start Voice Call</span>
        </button>
      </main>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-center shrink-0">
        <p className="text-[11px] text-slate-400 font-medium">
          Powered by <span className="text-slate-600 font-semibold">Pravakta.ai</span>
        </p>
      </div>

      {/* Embedded Voice Panel */}
      <MotherMetaVoicePanel
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        embedded
      />
    </div>
  );
}
