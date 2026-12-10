import { OTP_TTL_SECONDS } from './env.ts';
import { createOtpChallenge, getUserById } from './db.ts';
import { sendMail } from './mailer.ts';

export interface IssuedOtp {
	challengeId: string;
	delivered: boolean;
	expiresAt: string;
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

/**
 * Creates a fresh login OTP challenge for the user and delivers the code by
 * email. Any previous outstanding challenge for the user is invalidated.
 */
export async function issueLoginOtp(userId: string): Promise<IssuedOtp> {
	const user = getUserById(userId);
	if (!user) throw new Error('User not found.');

	const { challengeId, code, expiresAt } = createOtpChallenge(userId, 'login');
	const minutes = Math.max(1, Math.round(OTP_TTL_SECONDS / 60));

	const result = await sendMail({
		to: user.email,
		subject: `Your Perkfold verification code: ${code}`,
		text: `Hello ${user.name},\n\nYour Perkfold verification code is ${code}.\nIt expires in ${minutes} minutes.\n\nIf you did not try to sign in, you can ignore this email.`,
		html: `<p>Hello ${escapeHtml(user.name)},</p><p>Your Perkfold verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p><p>This code expires in ${minutes} minutes. If you did not try to sign in, you can ignore this email.</p>`
	});

	return { challengeId, delivered: result.delivered, expiresAt };
}
