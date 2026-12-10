import nodemailer from 'nodemailer';
import { getServerEnv } from './env.ts';

export interface MailMessage {
	to: string;
	subject: string;
	text: string;
	html?: string;
}

export interface MailResult {
	delivered: boolean;
	provider: 'smtp' | 'console';
}

/**
 * Sends transactional email through SMTP when configured. When SMTP is not
 * configured (e.g. local development) the message is written to the server
 * log so the flow can still be completed without an external provider.
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
	const env = getServerEnv();

	if (!env.smtpHost) {
		console.log(
			`\n[perkfold-cloud] (dev) outgoing email\n  to: ${message.to}\n  subject: ${message.subject}\n  ${message.text.replace(/\n/g, '\n  ')}\n`
		);
		return { delivered: false, provider: 'console' };
	}

	const transporter = nodemailer.createTransport({
		host: env.smtpHost,
		port: env.smtpPort,
		secure: env.smtpSecure,
		auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined
	});

	await transporter.sendMail({
		from: env.mailFrom,
		to: message.to,
		subject: message.subject,
		text: message.text,
		html: message.html
	});

	return { delivered: true, provider: 'smtp' };
}
