// Sending email through Brevo (transactional email API).
//   BREVO_API_KEY   the API key from Brevo (SMTP & API > API Keys). A SECRET: only in backend/.env, never in git.
//   SENDER_EMAIL    the sender address. It must be a sender that is verified in Brevo.
//   SENDER_NAME     the name shown to the reader (default "NewLitera").
//   BREVO_API_URL   replaces https://api.brevo.com/v3 (used to test with a local stand-in).
// Without BREVO_API_KEY and SENDER_EMAIL nothing leaves this computer: while developing, the message is printed in the terminal
// where the server runs, so a link in it can be opened by hand. On a live server (NODE_ENV=production) it is NOT printed,
// because it holds a secret link.
// sendMail never throws: a failed email must not break the page that asked for it. It answers true when Brevo accepted it.

interface Mail {
    to: string;
    subject: string;
    text: string;
    /** A button in the HTML version of the message (the text version holds the same link as plain text). */
    action?: { label: string; url: string };
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

// A plain, small HTML message in the site's colours (cream paper, royal green). Email programs ignore most CSS, so it is inline.
function toHtml(mail: Mail): string {
    const paragraphs = mail.text
        .split('\n\n')
        .map((part) => `<p style="margin:0 0 16px">${escapeHtml(part).replace(/\n/g, '<br>')}</p>`)
        .join('');
    const button = mail.action
        ? `<p style="margin:24px 0"><a href="${escapeHtml(mail.action.url)}" style="background:#123524;color:#f3efe4;padding:12px 22px;border-radius:4px;text-decoration:none;display:inline-block">${escapeHtml(mail.action.label)}</a></p>`
        : '';
    return `<div style="background:#f3efe4;padding:24px;font-family:Georgia,serif;color:#1b1b1b;font-size:16px;line-height:1.6"><div style="max-width:520px;margin:0 auto"><p style="margin:0 0 20px;font-size:22px;color:#123524">NewLitera</p>${paragraphs}${button}</div></div>`;
}

export async function sendMail(mail: Mail): Promise<boolean> {
    const key = process.env.BREVO_API_KEY;
    const from = process.env.SENDER_EMAIL;
    if (!key || !from) {
        if (process.env.NODE_ENV === 'production') {
            console.warn(`[mail] BREVO_API_KEY or SENDER_EMAIL is not set: the message to a user was not sent (${mail.subject}).`);
        } else {
            console.log(`\n[mail:dev] To: ${mail.to}\n[mail:dev] Subject: ${mail.subject}\n${mail.text}\n`);
        }
        return false;
    }
    try {
        const res = await fetch(`${process.env.BREVO_API_URL || 'https://api.brevo.com/v3'}/smtp/email`, {
            method: 'POST',
            headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
                sender: { name: process.env.SENDER_NAME || 'NewLitera', email: from },
                to: [{ email: mail.to }],
                subject: mail.subject,
                textContent: mail.text,
                htmlContent: toHtml(mail),
            }),
            signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
            // Brevo's answer says what is wrong (for example an unverified sender). It never holds the key.
            console.error(`[mail] Brevo refused the message (${res.status}): ${(await res.text()).slice(0, 300)}`);
            return false;
        }
        return true;
    } catch (error) {
        console.error('[mail] The message could not be sent:', error instanceof Error ? error.message : error);
        return false;
    }
}
