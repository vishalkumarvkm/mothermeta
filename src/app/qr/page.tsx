"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, QrCode, ExternalLink } from "lucide-react";

export default function QrGeneratorPage() {
  const [targetUrl, setTargetUrl] = useState("https://tmltest.online/mothermeta/?autostart=1");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const origin = window.location.origin;
      const base = window.location.pathname.startsWith("/mothermeta") ? "/mothermeta" : "";
      setTargetUrl(`${origin}${base}/?autostart=1`);
    }
  }, []);

  useEffect(() => {
    if (!targetUrl) return;
    QRCode.toDataURL(targetUrl, {
      width: 600,
      margin: 2,
      color: {
        dark: "#1e1b4b",
        light: "#ffffff",
      },
    })
      .then(setQrDataUrl)
      .catch((err) => console.error("QR generation failed:", err));
  }, [targetUrl]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = "mothermeta-ananya-qr.png";
    link.click();
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8 text-center">
        <div className="flex justify-center mb-5">
          <img
            src="https://mothermeta.com/wp-content/themes/mothermeta-theme/assets/img/logo.png"
            alt="MotherMeta"
            className="h-9 w-auto object-contain"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-100 mb-3">
          <QrCode className="w-3.5 h-3.5" />
          <span>Instant Voice Assistant QR</span>
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
          Scan to Talk to Ananya
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mb-6">
          Scanning this QR code opens MotherMeta AI and automatically launches the voice assistant.
        </p>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 inline-flex items-center justify-center mb-6">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code to launch MotherMeta AI Voice Assistant"
              className="w-56 h-56 sm:w-64 sm:h-64 rounded-lg"
            />
          ) : (
            <div className="w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center text-xs text-slate-400">
              Generating QR...
            </div>
          )}
        </div>

        <div className="text-left mb-5">
          <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
            Target URL
          </label>
          <input
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            className="w-full px-3.5 py-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleDownload}
            disabled={!qrDataUrl}
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm px-5 py-3 rounded-full shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>
          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm px-5 py-3 rounded-full transition-all flex items-center justify-center gap-2"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Test Link</span>
          </a>
        </div>
      </div>
    </div>
  );
}
