import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { authenticateLocalUser, createSession, ensureDemoUser } from '#lib/server/db.ts';
import {
	OTP_COOKIE_NAME,
	OTP_TTL_SECONDS,
	SESSION_COOKIE_NAME,
	getServerEnv
} from '#lib/server/env.ts';
import { issueLoginOtp } from '#lib/server/otp.ts';
import { safeNextPath, validateLogin } from '#lib/domain/validation.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) {
		throw redirect(303, safeNextPath(url.searchParams.get('next')));
	}
	return {
		next: safeNextPath(url.searchParams.get('next')),
		errorParam: url.searchParams.get('error'),
		providerParam: url.searchParams.get('provider')
	};
};

export const actions: Actions = {
	login: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const email = String(form.get('email') || '').trim();
		const password = String(form.get('password') || '');
		const nextPath = safeNextPath(
			String(form.get('next') || url.searchParams.get('next') || '/app')
		);

		const errors = validateLogin({ email, password });
		if (Object.keys(errors).length > 0) {
			return fail(400, { errors, email });
		}

		const auth = authenticateLocalUser(email, password);
		if (!auth) {
			return fail(401, { errors: { password: 'Invalid email or password.' }, email });
		}

		const env = getServerEnv();
		let delivered = false;
		try {
			const otp = await issueLoginOtp(auth.user.id);
			delivered = otp.delivered;
			cookies.set(OTP_COOKIE_NAME, otp.challengeId, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: env.nodeEnv === 'production',
				maxAge: OTP_TTL_SECONDS
			});
		} catch (err) {
			console.error('[perkfold-cloud] Failed to send login OTP:', err);
			return fail(500, {
				errors: { form: 'Could not send the verification code. Please try again.' },
				email
			});
		}

		throw redirect(
			303,
			`/login/verify?next=${encodeURIComponent(nextPath)}&delivered=${delivered ? 'true' : 'false'}`
		);
	},

	demo: async ({ cookies, url }) => {
		const env = getServerEnv();
		if (!env.allowDemoLogin) {
			return fail(403, { errors: { form: 'Demo login is disabled in this environment.' } });
		}
		const nextPath = safeNextPath(url.searchParams.get('next'));
		const { user } = ensureDemoUser();
		const { token } = createSession(user.id);
		cookies.set(SESSION_COOKIE_NAME, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: env.nodeEnv === 'production',
			maxAge: 60 * 60 * 24 * 7
		});
		throw redirect(303, nextPath);
	}
};
