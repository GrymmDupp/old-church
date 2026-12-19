import 'server-only'
import type { ReceiptEmail } from './receipt'

// Gmail adapter. Google is used only for email receipts and Calendar milestones.

export type SendResult = { sent: boolean; provider: 'gmail' | 'stub'; id?: string; message: string }

export interface EmailSender {
  send(msg: { to: string; subject: string; html: string; text: string }): Promise<SendResult>
}

/** No-op implementation: logs and reports that nothing was sent. */
export class StubEmailSender implements EmailSender {
  async send(msg: { to: string; subject: string; html: string; text: string }): Promise<SendResult> {
    console.log('[email stub] would send to', msg.to, '·', msg.subject)
    return { sent: false, provider: 'stub', message: 'Email not sent: Gmail sending is not connected yet.' }
  }
}

export function getEmailSender(): EmailSender {
  // TODO(google-oauth): when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN are set,
  // return a GmailSender that exchanges the refresh token and calls
  // POST https://gmail.googleapis.com/gmail/v1/users/me/messages/send with a base64url MIME message
  // (multipart/alternative: text + html), from GOOGLE_SENDER_EMAIL. Scope: gmail.send only.
  return new StubEmailSender()
}

export async function sendReceipt(to: string, receipt: ReceiptEmail): Promise<SendResult> {
  return getEmailSender().send({ to, ...receipt })
}
