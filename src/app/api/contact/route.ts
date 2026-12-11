import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

const recentLeads = new Map<string, number>();
const DEDUPLICATION_WINDOW_MS = 30000;

// MotherMeta lead recipients (production)
const MOTHERMETA_LEAD_RECIPIENTS = ['sam@thinkmindlabs.com', 'js@mothermeta.com', 'jk@mothermeta.com'];

export async function POST(req: Request) {
  try {
    const data = await req.json();

    let {
      firstName,
      lastName,
      email,
      phone,
      companyName,
      industry,
      additionalInfo,
      city,
      country,
      requirement,
      productOrService,
      preferredDate,
      preferredTime,
    } = data;

    email = (email || '').replace(/^mailto:/i, '').toLowerCase().trim();
    phone = (phone || '').trim();

    const leadKey = `${email}:${phone}`;
    const now = Date.now();
    const lastSubmission = recentLeads.get(leadKey);

    if (lastSubmission && (now - lastSubmission) < DEDUPLICATION_WINDOW_MS) {
      return NextResponse.json({ success: true, deduplicated: true });
    }
    recentLeads.set(leadKey, now);

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptionsInternal = {
      from: `"MotherMeta AI via Pravakta" <${process.env.EMAIL_USER}>`,
      to: MOTHERMETA_LEAD_RECIPIENTS,
      subject: `New MotherMeta Lead: ${firstName} ${lastName}${companyName && companyName !== 'Not Specified' ? ` (${companyName})` : ''}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
          <div style="border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 18px;">
            <h2 style="margin: 0; color: #1e1b4b;">New MotherMeta AI Lead Captured (Ananya)</h2>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b;">Sent via Pravakta.ai Enterprise Voice Infrastructure</p>
          </div>
          <p><strong>Full Name:</strong> ${firstName} ${lastName}</p>
          <p><strong>Business Email:</strong> ${email}</p>
          <p><strong>Mobile Number:</strong> ${phone || 'N/A'}</p>
          <p><strong>Company / Organization:</strong> ${companyName || 'Not Specified'}</p>
          <p><strong>City / Country:</strong> ${[city, country].filter(Boolean).join(', ') || 'Not Specified'}</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
          <p><strong>Product / Service Interest:</strong> ${productOrService || industry || 'Not Specified'}</p>
          <p><strong>Business Requirement:</strong> ${requirement || 'Not Specified'}</p>
          <p><strong>Preferred Callback Date:</strong> ${preferredDate || 'Not Specified'}</p>
          <p><strong>Preferred Callback Time:</strong> ${preferredTime || 'Not Specified'}</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
          <p><strong>Additional Notes:</strong></p>
          <div style="background-color: #f8fafc; padding: 14px; border-radius: 8px; white-space: pre-wrap; font-size: 14px; line-height: 1.5; border: 1px solid #cbd5e1;">${additionalInfo || 'None'}</div>
        </div>
      `,
    };

    const mailOptionsUser = {
      from: `"MotherMeta AI | Pravakta.ai" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Thank You for Connecting with MotherMeta",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px; line-height: 1.6; color: #333;">
          <h2 style="color: #4F46E5; margin-top: 0;">Hello ${firstName},</h2>
          <p>Thank you for speaking with <strong>Ananya</strong>, MotherMeta's AI Enterprise Technology Consultant.</p>
          <p>We have received your enquiry${companyName && companyName !== 'Not Specified' ? ` for <strong>${companyName}</strong>` : ''}. A relevant domain expert from <strong>MotherMeta Private Limited</strong> will review your requirements and reach out to you${preferredDate || preferredTime ? ` around <strong>${[preferredDate, preferredTime].filter(Boolean).join(' at ')}</strong>` : ' shortly'}.</p>
          <div style="background-color: #f8fafc; padding: 14px; border-radius: 8px; margin: 18px 0; border: 1px solid #e2e8f0; font-size: 13px;">
            <p style="margin: 4px 0;"><strong>Product / Service:</strong> ${productOrService || industry || 'Enterprise Technology Consulting'}</p>
            <p style="margin: 4px 0;"><strong>Requirement:</strong> ${requirement || additionalInfo || 'General Consultation'}</p>
          </div>
          <p style="margin-top: 24px;">Warm regards,<br /><strong>MotherMeta Private Limited</strong><br /><span style="font-size: 12px; color: #64748b;">Powered by Pravakta.ai Enterprise Voice Infrastructure</span></p>
        </div>
      `,
    };

    await Promise.all([
      transporter.sendMail(mailOptionsInternal),
      transporter.sendMail(mailOptionsUser),
    ]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('SMTP Error:', error);
    return NextResponse.json(
      { error: 'Failed to send enquiry', details: error.message },
      { status: 500 }
    );
  }
}
