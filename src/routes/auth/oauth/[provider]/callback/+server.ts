import crypto from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createSession, upsertOAuthUser } from '$lib/server/db.ts';
import { OAUTH_STATE_COOKIE, SESSION_COOKIE_NAME, getServerEnv } from '$lib/server/env.ts';
import { exchangeCodeForProfile, parseOAuthProvider } from '$lib/server/oauth.ts';

function safeEquals(a: string, b: string): boolean {
	const bufA = Buffer.from(a, 'utf8');
	const bufB = Buffer.from(b, 'utf8');
	return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export const GET: RequestHandler = async ({ params, url, cookies }) => {
	const provider = parseOAuthProvider(params.provider);
	const rawStateCookie = cookies.get(OAUTH_STATE_COOKIE);
	cookies.delete(OAUTH_STATE_COOKIE, { path: '/' });

	if (!provider || !rawStateCookie) {
		throw redirect(303, '/login?error=oauth_state_mismatch');
	}

	let parsedCookie: { provider: string; state: string; codeVerifier: string | null };
	try {
		parsedCookie = JSON.parse(rawStateCookie);
	} catch {
		throw redirect(303, '/login?error=oauth_state_mismatch');
	}

	const incomingState = url.searchParams.get('state') || '';
	const code = url.searchParams.get('code') || '';

	if (
		parsedCookie.provider !== provider ||
		!code ||
		!incomingState ||
		!safeEquals(parsedCookie.state, incomingState)
	) {
		throw redirect(303, '/login?error=oauth_state_mismatch');
	}

	const env = getServerEnv();
	const origin = env.appOrigin || url.origin;

	try {
		const profile = await exchangeCodeForProfile(
			provider,
			code,
			origin,
			parsedCookie.codeVerifier
		);
		const { user } = upsertOAuthUser(profile);
		const { token } = createSession(user.id);
		cookies.set(SESSION_COOKIE_NAME, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: env.nodeEnv === 'production',
			maxAge: 60 * 60 * 24 * 7
		});
	} catch (err) {
		console.error('[perkfold-cloud] OAuth callback failed:', err);
		throw redirect(303, `/login?error=oauth_failed&provider=${provider}`);
	}

	throw redirect(303, '/app');
};
