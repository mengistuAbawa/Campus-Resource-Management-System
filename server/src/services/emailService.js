const nodemailer = require('nodemailer');
const config = require('../config/environment');

let transporter;

function getTransporter() {
  if (!config.email.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.secure,
      auth: { user: config.email.user, pass: config.email.password },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return transporter;
}

async function sendPasswordResetEmail(email, resetUrl) {
  const mailer = getTransporter();
  if (!mailer) {
    if (config.nodeEnv === 'production') {
      throw new Error('Email delivery is not configured in production');
    }
    console.info(`[development email] Password reset for ${email}: ${resetUrl}`);
    return;
  }
  await mailer.sendMail({
    from: config.email.from,
    to: email,
    subject: 'Reset your CRMS password',
    text: `Use this link to reset your Campus Resource Management System password. It expires in ${config.resetTokenMinutes} minutes:\n\n${resetUrl}`,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

module.exports = { sendPasswordResetEmail };
