import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

/**
 * POST /api/web-transcript
 * Receives web voice conversation transcripts and emails them directly to the admin.
 * Target recipient: mailtovishal12030@gmail.com
 */

const TARGET_EMAIL = process.env.TRANSCRIPT_RECIPIENT_EMAIL || 'mailtovishal12030@gmail.com';
const BACKEND_URL = process.env.PRAVAKTA_BACKEND_URL || 'http://187.127.153.177:8000';
const API_KEY = 'pvkt-web-transcript-2024';

// In-memory deduplication cache to prevent duplicate email sends
const recentTranscripts = new Map<string, number>();
const DEDUPLICATION_WINDOW_MS = 60000; // 60 seconds

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      session_id,
      agent_id,
      agent_name,
      industry,
      language,
      segments,
      started_at,
      ended_at,
      duration_secs,
      lead_info,
      source_url,
    } = body;

    // Deduplication check by session_id
    if (session_id) {
      const now = Date.now();
      const lastSent = recentTranscripts.get(session_id);
      if (lastSent && (now - lastSent) < DEDUPLICATION_WINDOW_MS) {
        console.log(`[web-transcript] Deduplicated request for session_id ${session_id}. Skipping email.`);
        return NextResponse.json({ success: true, deduplicated: true }, { status: 200 });
      }
      recentTranscripts.set(session_id, now);
    }

    // Do not process empty transcripts
    if (!segments || !Array.isArray(segments) || segments.length === 0) {
      return NextResponse.json(
        { message: 'No transcript segments to process' },
        { status: 200 }
      );
    }

    // 1. Format metadata
    const startTimeFormatted = started_at ? new Date(started_at).toLocaleString() : new Date().toLocaleString();
    const durationFormatted = duration_secs ? `${Math.round(duration_secs)} seconds` : 'N/A';
    const agentLabel = agent_name ? `${agent_name} (${agent_id || 'Voice Agent'})` : (agent_id || 'TRANSEARCH Sara');

    // 2. Format transcript HTML dialogue
    const transcriptHtml = segments.map((seg: any) => {
      const isUser = seg.speaker === 'User';
      const speakerName = isUser ? 'Candidate / User' : (agent_name || 'Sara (TRANSEARCH Agent)');
      const bgColor = isUser ? '#f0f4f9' : '#fff8e6';
      const borderColor = isUser ? '#1a73e8' : '#d4af37';
      const textColor = isUser ? '#1f2937' : '#374151';

      return `
        <div style="margin-bottom: 12px; padding: 12px 16px; background-color: ${bgColor}; border-left: 4px solid ${borderColor}; border-radius: 6px;">
          <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; color: ${borderColor}; margin-bottom: 4px;">
            ${speakerName}
          </div>
          <div style="font-size: 14px; color: ${textColor}; line-height: 1.5; white-space: pre-wrap;">
            ${seg.text}
          </div>
        </div>
      `;
    }).join('');

    // 3. Format Lead Details if captured
    let leadDetailsHtml = '';
    if (lead_info && (lead_info.name || lead_info.email || lead_info.phone)) {
      leadDetailsHtml = `
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
          <h3 style="margin-top: 0; margin-bottom: 10px; color: #0f172a; font-size: 15px;">📋 Captured Lead Information</h3>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Name:</strong> ${lead_info.name || 'N/A'}</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Email:</strong> ${lead_info.email || 'N/A'}</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Phone:</strong> ${lead_info.phone || 'N/A'}</p>
          ${lead_info.currentRole ? `<p style="margin: 4px 0; font-size: 13px;"><strong>Role/Industry:</strong> ${lead_info.currentRole}</p>` : ''}
          ${lead_info.notes ? `<p style="margin: 4px 0; font-size: 13px;"><strong>Notes/Alignment:</strong> ${lead_info.notes}</p>` : ''}
        </div>
      `;
    }

    // 4. Send email if SMTP credentials are configured
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST || 'smtp.gmail.com',
          port: Number(process.env.SMTP_PORT) || 587,
          secure: false,
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
          },
        });

        const candidateName = lead_info?.name ? ` - Candidate: ${lead_info.name}` : '';
        const subject = `[Voice Transcript] ${agentLabel}${candidateName} (${durationFormatted})`;

        const mailOptions = {
          from: `"Pravakta Voice Analytics" <${process.env.EMAIL_USER}>`,
          to: TARGET_EMAIL,
          subject: subject,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 680px; margin: 0 auto; padding: 20px; color: #333; border: 1px solid #e5e7eb; border-radius: 12px;">
              <div style="border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px;">
                <h2 style="margin: 0; color: #0f172a; font-size: 20px;">🎙️ Pravakta Voice Chat Transcript</h2>
                <p style="margin: 4px 0 0 0; color: #64748b; font-size: 12px;">Session ID: ${session_id || 'N/A'}</p>
              </div>

              <div style="background-color: #f1f5f9; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; font-size: 13px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                <div><strong>Agent:</strong> ${agentLabel}</div>
                <div><strong>Industry/Role:</strong> ${industry || 'Logistics / General'}</div>
                <div><strong>Date & Time:</strong> ${startTimeFormatted}</div>
                <div><strong>Duration:</strong> ${durationFormatted}</div>
                ${language ? `<div><strong>Language:</strong> ${language}</div>` : ''}
                ${source_url ? `<div style="grid-column: span 2;"><strong>Source URL:</strong> ${source_url}</div>` : ''}
              </div>

              ${leadDetailsHtml}

              <h3 style="color: #0f172a; font-size: 16px; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">
                💬 Conversation Transcript
              </h3>

              <div style="margin-bottom: 24px;">
                ${transcriptHtml}
              </div>

              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
              <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
                Sent automatically by Pravakta Voice Agent System · Pravakta.ai
              </p>
            </div>
          `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`[web-transcript] Transcript emailed successfully to ${TARGET_EMAIL} for session ${session_id}`);
      } catch (mailErr: any) {
        console.warn('[web-transcript] SMTP send failed:', mailErr?.message);
      }
    } else {
      console.log(`[web-transcript] Transcript recorded for session ${session_id} (email skipped: EMAIL_USER/EMAIL_PASS not configured).`);
    }

    // Optional background forward to Python backend if configured
    if (process.env.PRAVAKTA_BACKEND_URL) {
      fetch(`${BACKEND_URL}/api/v1/web-transcripts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': API_KEY,
        },
        body: JSON.stringify(body),
      }).catch((err) => {
        console.warn('[web-transcript] Optional python backend forward failed:', err?.message);
      });
    }

    return NextResponse.json({ success: true, message: 'Transcript recorded successfully' }, { status: 200 });

  } catch (error: any) {
    console.error('[web-transcript] Error sending transcript email:', error?.message);
    return NextResponse.json(
      { error: 'Failed to process transcript email', details: error?.message },
      { status: 500 }
    );
  }
}

