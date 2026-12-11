const nodemailer = require('nodemailer');

function getTransporter() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!user || !pass) {
    throw new Error('Email OTP service is not configured on the server (missing SMTP_USER / SMTP_PASS)');
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass }
  });
}

async function sendOtpEmail(toEmail, otp, purpose) {
  const transporter = getTransporter();
  const fromEmail = (process.env.SMTP_USER || '').trim();
  const actionLabel = purpose === 'signup' ? 'Verify your Uni Mart account' : 'Reset your Uni Mart password';

  await transporter.sendMail({
    from: `"Uni Mart" <${fromEmail}>`,
    to: toEmail,
    subject: `${actionLabel} — OTP: ${otp}`,
    text: `Your Uni Mart verification code is ${otp}. It expires in 10 minutes. If you did not request this, please ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #eee;border-radius:12px">
        <h2 style="color:#6f42c1;margin-top:0">Uni Mart</h2>
        <p>${actionLabel}:</p>
        <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 20px;background:#f5f0ff;color:#6f42c1;border-radius:8px;text-align:center;margin:16px 0">${otp}</div>
        <p style="color:#666;font-size:13px">This code expires in <strong>10 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
      </div>
    `
  });
}

module.exports = { sendOtpEmail };
