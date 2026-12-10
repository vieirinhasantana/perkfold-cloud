import crypto from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { upsertOAuthUser } from '#lib/server/db.ts';
import {
	OAUTH_STATE_COOKIE,
	OTP_COOKIE_NAME,
	OTP_TTL_SECONDS,
	getServerEnv
} from '#lib/server/env.ts';
import { exchangeCodeForProfile, parseOAuthProvider } from '#lib/server/oauth.ts';
import { issueLoginOtp } from '#lib/server/otp.ts';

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

	let delivered = false;
	try {
		const profile = await exchangeCodeForProfile(
			provider,
			code,
			origin,
			parsedCookie.codeVerifier
		);
		const { user } = upsertOAuthUser(profile);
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
		console.error('[perkfold-cloud] OAuth callback failed:', err);
		throw redirect(303, `/login?error=oauth_failed&provider=${provider}`);
	}

	throw redirect(303, `/login/verify?next=%2Fapp&delivered=${delivered ? 'true' : 'false'}`);
};
