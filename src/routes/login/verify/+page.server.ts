import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	createSession,
	getOtpChallenge,
	getUserById,
	verifyOtpChallenge
} from '#lib/server/db.ts';
import {
	OTP_COOKIE_NAME,
	OTP_MAX_ATTEMPTS,
	OTP_TTL_SECONDS,
	SESSION_COOKIE_NAME,
	getServerEnv
} from '#lib/server/env.ts';
import { issueLoginOtp } from '#lib/server/otp.ts';
import { maskEmail, safeNextPath, validateOtpCode } from '#lib/domain/validation.ts';

function readPendingChallenge(cookies: import('@sveltejs/kit').Cookies) {
	const challengeId = cookies.get(OTP_COOKIE_NAME);
	if (!challengeId) return null;
	const challenge = getOtpChallenge(challengeId);
	if (!challenge || challenge.consumedAt) return null;
	return challenge;
}

export const load: PageServerLoad = async ({ cookies, url }) => {
	const challenge = readPendingChallenge(cookies);
	if (!challenge) {
		cookies.delete(OTP_COOKIE_NAME, { path: '/' });
		throw redirect(303, '/login?error=otp_expired');
	}
	if (challenge.expiresAt <= new Date().toISOString()) {
		cookies.delete(OTP_COOKIE_NAME, { path: '/' });
		throw redirect(303, '/login?error=otp_expired');
	}
	if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
		cookies.delete(OTP_COOKIE_NAME, { path: '/' });
		throw redirect(303, '/login?error=otp_locked');
	}

	const user = getUserById(challenge.userId);
	if (!user) {
		cookies.delete(OTP_COOKIE_NAME, { path: '/' });
		throw redirect(303, '/login?error=otp_expired');
	}

	return {
		email: maskEmail(user.email),
		next: safeNextPath(url.searchParams.get('next')),
		delivered: url.searchParams.get('delivered') !== 'false'
	};
};

export const actions: Actions = {
	verify: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const code = String(form.get('code') || '');
		const nextPath = safeNextPath(
			String(form.get('next') || url.searchParams.get('next') || '/app')
		);
		const challenge = readPendingChallenge(cookies);
		if (!challenge) {
			throw redirect(303, '/login?error=otp_expired');
		}

		const formatError = validateOtpCode(code);
		if (formatError) {
			return fail(400, { errors: { code: formatError }, next: nextPath });
		}

		const result = verifyOtpChallenge(challenge.id, code);
		if (!result.ok) {
			if (result.reason === 'expired' || result.reason === 'consumed') {
				cookies.delete(OTP_COOKIE_NAME, { path: '/' });
				throw redirect(303, '/login?error=otp_expired');
			}
			if (result.reason === 'too_many_attempts') {
				cookies.delete(OTP_COOKIE_NAME, { path: '/' });
				throw redirect(303, '/login?error=otp_locked');
			}
			const message =
				result.reason === 'invalid'
					? `Incorrect code.${typeof result.attemptsLeft === 'number' ? ` ${result.attemptsLeft} attempt(s) left.` : ''}`
					: 'Verification failed. Please request a new code.';
			return fail(400, { errors: { code: message }, next: nextPath });
		}

		const env = getServerEnv();
		const { token } = createSession(result.userId);
		cookies.delete(OTP_COOKIE_NAME, { path: '/' });
		cookies.set(SESSION_COOKIE_NAME, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: env.nodeEnv === 'production',
			maxAge: 60 * 60 * 24 * 7
		});

		throw redirect(303, nextPath);
	},

	resend: async ({ cookies, url }) => {
		const challenge = readPendingChallenge(cookies);
		if (!challenge) {
			throw redirect(303, '/login?error=otp_expired');
		}
		try {
			const otp = await issueLoginOtp(challenge.userId);
			const env = getServerEnv();
			cookies.set(OTP_COOKIE_NAME, otp.challengeId, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: env.nodeEnv === 'production',
				maxAge: OTP_TTL_SECONDS
			});
			return { resent: true, delivered: otp.delivered, next: safeNextPath(url.searchParams.get('next')) };
		} catch (err) {
			console.error('[perkfold-cloud] Failed to resend OTP:', err);
			return fail(500, { errors: { form: 'Could not resend the code. Try again.' } });
		}
	}
};
