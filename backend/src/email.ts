import type { Config } from './config.js';
import { createHash } from 'node:crypto';
import { Content, Message } from './models.js';
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
}
export async function sendEmail(
  config: Config,
  to: string,
  subject: string,
  text: string,
  replyTo?: string,
  idempotencyKey?: string,
) {
  if (!config.BREVO_API_KEY || !config.EMAIL_FROM)
    throw new Error('Email service is not configured');
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: { 'api-key': config.BREVO_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent:
        '<!doctype html><html><body style="font:16px/1.6 Arial,sans-serif;color:#0f172a;padding:24px"><h1>TheRushCode</h1><p style="white-space:pre-wrap">' +
        escapeHtml(text) +
        '</p></body></html>',
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      ...(idempotencyKey
        ? {
            headers: {
              idempotencyKey: createHash('sha256')
                .update(idempotencyKey)
                .digest('hex')
                .slice(0, 32),
            },
          }
        : {}),
    }),
  });
  if (!response.ok) throw new Error('Email provider rejected delivery (' + response.status + ')');
}
export async function deliverInquiry(config: Config, id: string) {
  const message = await Message.findOneAndUpdate(
    { _id: id, $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lt: new Date() } }] },
    {
      $set: { deliveryLeaseUntil: new Date(Date.now() + 60000) },
      $inc: { notificationAttempts: 1 },
    },
    { returnDocument: 'after' },
  );
  if (!message) return;
  const settings = await Content.findOne({ kind: 'settings' });
  try {
    if (message.notification !== 'sent' && settings?.data.notificationEnabled !== false) {
      try {
        if (!config.CONTACT_NOTIFICATION_EMAIL)
          throw new Error('Notification recipient is not configured');
        await sendEmail(
          config,
          config.CONTACT_NOTIFICATION_EMAIL,
          'Portfolio inquiry: ' + message.subject,
          [message.name, message.email, message.inquiryType, message.message].join('\n\n'),
          message.email || undefined,
          'inquiry-' + id,
        );
        message.notification = 'sent';
      } catch {
        message.notification = config.BREVO_API_KEY ? 'failed' : 'unavailable';
      }
    }
    if (message.acknowledgement !== 'sent' && settings?.data.acknowledgementEnabled === true) {
      try {
        await sendEmail(
          config,
          message.email!,
          'Your inquiry has been received',
          'Hello ' +
            message.name +
            ',\n\nThank you for contacting TheRushCode. Your inquiry has been saved and will be reviewed.\n\nRushikesh Waghmare',
          undefined,
          'ack-' + id,
        );
        message.acknowledgement = 'sent';
      } catch {
        message.acknowledgement = config.BREVO_API_KEY ? 'failed' : 'unavailable';
      }
    }
    await message.save();
  } finally {
    await Message.updateOne({ _id: id }, { $unset: { deliveryLeaseUntil: 1 } });
  }
}
