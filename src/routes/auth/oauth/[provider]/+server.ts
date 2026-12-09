import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { OAUTH_STATE_COOKIE, getServerEnv } from '$lib/server/env.ts';
import { buildAuthorizationUrl, parseOAuthProvider } from '$lib/server/oauth.ts';

export const GET: RequestHandler = async ({ params, cookies, url }) => {
	const provider = parseOAuthProvider(params.provider);
	if (!provider) {
		throw redirect(303, '/login?error=oauth_failed');
	}

	const env = getServerEnv();
	const origin = env.appOrigin || url.origin;
	const auth = buildAuthorizationUrl(provider, origin);

	if (!auth) {
		throw redirect(303, `/login?error=provider_not_configured&provider=${provider}`);
	}

	cookies.set(
		OAUTH_STATE_COOKIE,
		JSON.stringify({
			provider,
			state: auth.state,
			codeVerifier: auth.codeVerifier
		}),
		{
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: env.nodeEnv === 'production',
			maxAge: 60 * 10
		}
	);

	throw redirect(302, auth.url);
};
