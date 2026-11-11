// Sending email. No email service is connected yet, so nothing leaves this computer.
// While developing, the message is printed in the terminal where the server runs, so a link in it can be
// opened by hand. On a live server (NODE_ENV=production) the message is NOT printed, because it holds a secret link.
// TODO(kanzul): choose an email service (for example Resend, Brevo or SMTP of the domain) and send here.

interface Mail {
    to: string;
    subject: string;
    text: string;
}

export async function sendMail(mail: Mail): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
        console.warn(`[mail] No email service is connected: the message to a user was not sent (${mail.subject}).`);
        return;
    }
    console.log(`\n[mail:dev] To: ${mail.to}\n[mail:dev] Subject: ${mail.subject}\n${mail.text}\n`);
}
