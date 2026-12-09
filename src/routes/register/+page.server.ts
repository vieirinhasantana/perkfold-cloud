import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createLocalUser, createSession } from '$lib/server/db.ts';
import { SESSION_COOKIE_NAME, getServerEnv } from '$lib/server/env.ts';

function isValidEmail(email: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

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

		if (!name || !email || password.length < 8) {
			return fail(400, {
				error: 'Enter your name, a valid email and a password of at least 8 characters.',
				name,
				email
			});
		}

		if (!isValidEmail(email)) {
			return fail(400, {
				error: 'Enter a valid email address.',
				name,
				email
			});
		}

		try {
			const { user } = createLocalUser({ name, email, password });
			const { token } = createSession(user.id);
			const env = getServerEnv();
			cookies.set(SESSION_COOKIE_NAME, token, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: env.nodeEnv === 'production',
				maxAge: 60 * 60 * 24 * 7
			});
		} catch (err) {
			return fail(400, {
				error: err instanceof Error ? err.message : 'Could not create account.',
				name,
				email
			});
		}

		throw redirect(303, '/app');
	}
};
