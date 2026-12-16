"use client";

import React, { useState, useEffect } from "react";
import { Play } from "lucide-react";
import MotherMetaVoicePanel from "@/components/MotherMetaVoicePanel";

export default function HomePage() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1" || params.get("open") === "1") {
      setIsOpen(true);
    }
  }, []);

  return (
    <div className="min-h-screen min-h-[100dvh] bg-slate-50 flex flex-col justify-end md:justify-center items-center overflow-hidden relative select-none p-0 md:p-4">
      {/* Landing Page Content */}
      <div className="absolute inset-0 z-0 flex flex-col bg-white overflow-y-auto">
        {/* Header */}
        <header className="w-full flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[#E8EAED] bg-white sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <img
              src="https://mothermeta.com/wp-content/themes/mothermeta-theme/assets/img/logo.png"
              alt="MotherMeta"
              className="h-8 sm:h-9 w-auto object-contain"
            />
            <span className="hidden sm:inline-block h-5 w-px bg-slate-200" />
            <div className="flex flex-col text-left">
              <span className="text-xs font-bold text-[#202124] tracking-tight">MotherMeta AI</span>
              <span className="text-[10px] text-[#5F6368] font-semibold tracking-normal">Enterprise Technology Consultant</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 px-3 rounded-full bg-indigo-50 text-indigo-900 font-bold text-xs flex items-center justify-center border border-indigo-200">
              Enterprise Tech &amp; AI
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center max-w-2xl mx-auto py-10">
          <div className="bg-white px-6 py-3.5 rounded-2xl shadow-md border border-slate-200/80 flex items-center justify-center mb-6">
            <img
              src="https://mothermeta.com/wp-content/themes/mothermeta-theme/assets/img/logo.png"
              alt="MotherMeta"
              className="h-9 sm:h-11 w-auto object-contain"
            />
          </div>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-black text-[#202124] tracking-tight mb-4">
            Talk to Ananya
          </h1>

          <p className="text-sm md:text-base text-[#5F6368] mb-8 font-medium leading-relaxed max-w-lg">
            MotherMeta&apos;s AI Enterprise Technology Consultant &amp; AI Solutions Advisor. Ask in English or Hindi about ERP implementation, AI automation, custom software, cybersecurity, and AI voice solutions.
          </p>

          <button
            onClick={async () => {
              try {
                const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
                const ctx = new AudioCtxClass({ latencyHint: 'playback' });
                await ctx.resume();
                (window as any).__primedAudioContext = ctx;
              } catch (e) {
                console.warn('[MotherMeta] Failed to prime AudioContext:', e);
              }
              setIsOpen(true);
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-8 py-4 rounded-full shadow-md hover:shadow-lg transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] flex items-center justify-center gap-3 cursor-pointer touch-manipulation"
          >
            <Play size={15} fill="currentColor" className="text-white" />
            <span className="text-sm font-semibold tracking-wide">Start Voice Call with Ananya</span>
          </button>
        </main>
      </div>

      {/* Voice Assistant Modal */}
      <MotherMetaVoicePanel
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </div>
  );
}
