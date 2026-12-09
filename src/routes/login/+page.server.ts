import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { authenticateLocalUser, createSession, ensureDemoUser } from '$lib/server/db.ts';
import { SESSION_COOKIE_NAME, getServerEnv } from '$lib/server/env.ts';

function sanitizeNext(nextUrl: string | null): string {
	if (!nextUrl || !nextUrl.startsWith('/') || nextUrl.startsWith('//')) {
		return '/app';
	}
	return nextUrl;
}

function isValidEmail(email: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) {
		throw redirect(303, sanitizeNext(url.searchParams.get('next')));
	}
	return {
		next: sanitizeNext(url.searchParams.get('next')),
		errorParam: url.searchParams.get('error'),
		providerParam: url.searchParams.get('provider')
	};
};

export const actions: Actions = {
	login: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const email = String(form.get('email') || '').trim();
		const password = String(form.get('password') || '');
		const nextPath = sanitizeNext(String(form.get('next') || url.searchParams.get('next') || '/app'));

		if (!email || !password) {
			return fail(400, { error: 'Enter your email and password.', email });
		}

		if (!isValidEmail(email)) {
			return fail(400, { error: 'Enter a valid email address.', email });
		}

		const auth = authenticateLocalUser(email, password);
		if (!auth) {
			return fail(401, { error: 'Invalid email or password.', email });
		}

		const { token } = createSession(auth.user.id);
		const env = getServerEnv();
		cookies.set(SESSION_COOKIE_NAME, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: env.nodeEnv === 'production',
			maxAge: 60 * 60 * 24 * 7
		});

		throw redirect(303, nextPath);
	},

	demo: async ({ cookies, url }) => {
		const env = getServerEnv();
		if (!env.allowDemoLogin) {
			return fail(403, { error: 'Demo login is disabled in this environment.' });
		}
		const nextPath = sanitizeNext(url.searchParams.get('next'));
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
