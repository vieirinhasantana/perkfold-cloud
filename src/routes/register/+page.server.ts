import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createLocalUser } from '#lib/server/db.ts';
import { OTP_COOKIE_NAME, OTP_TTL_SECONDS, getServerEnv } from '#lib/server/env.ts';
import { issueLoginOtp } from '#lib/server/otp.ts';
import { validateRegister } from '#lib/domain/validation.ts';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) {
		throw redirect(303, '/app');
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const form = await request.formData();
		const name = String(form.get('name') || '').trim();
		const email = String(form.get('email') || '').trim();
		const password = String(form.get('password') || '');
		const confirmPassword = String(form.get('confirmPassword') || '');

		const errors = validateRegister({ name, email, password, confirmPassword });
		if (Object.keys(errors).length > 0) {
			return fail(400, { errors, name, email });
		}

		const env = getServerEnv();
		let delivered = false;
		try {
			const { user } = createLocalUser({ name, email, password });
			const otp = await issueLoginOtp(user.id);
			delivered = otp.delivered;
			cookies.set(OTP_COOKIE_NAME, otp.challengeId, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: env.nodeEnv === 'production',
				maxAge: OTP_TTL_SECONDS
			});
		} catch (err) {
			const message = err instanceof Error ? err.message : 'Could not create account.';
			const isDuplicate = /already exists/i.test(message);
			return fail(400, {
				errors: isDuplicate ? { email: message } : { form: message },
				name,
				email
			});
		}

		throw redirect(
			303,
			`/login/verify?next=%2Fapp&delivered=${delivered ? 'true' : 'false'}`
		);
	}
};
