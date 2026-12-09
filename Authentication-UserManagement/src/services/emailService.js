const nodemailer = require('nodemailer');

async function sendPasswordResetEmail(to, resetUrl) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return false;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Reset your UniMart password',
    text: `A password reset was requested for your UniMart account. Open this link within ${process.env.PASSWORD_RESET_EXPIRES_MINUTES || 15} minutes: ${resetUrl}\n\nIf you did not request this, ignore this email.`,
    html: `<p>A password reset was requested for your UniMart account.</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in ${process.env.PASSWORD_RESET_EXPIRES_MINUTES || 15} minutes. If you did not request this, ignore this email.</p>`
  });
  return true;
}
module.exports = { sendPasswordResetEmail };
