import crypto from 'node:crypto';
import type { OAuthProvider } from '../domain/types.ts';
import { getServerEnv } from './env.ts';

export interface OAuthProfile {
	provider: OAuthProvider;
	providerAccountId: string;
	email: string;
	name: string;
	avatarUrl: string | null;
}

export function parseOAuthProvider(value: string): OAuthProvider | null {
	if (value === 'google' || value === 'facebook' || value === 'github') {
		return value;
	}
	return null;
}

function getCallbackUrl(provider: OAuthProvider, origin: string): string {
	return `${origin.replace(/\/$/, '')}/auth/oauth/${provider}/callback`;
}

function generatePkcePair(): { verifier: string; challenge: string } {
	const verifier = crypto.randomBytes(32).toString('base64url');
	const challenge = crypto.createHash('sha256').update(verifier, 'ascii').digest('base64url');
	return { verifier, challenge };
}

export function buildAuthorizationUrl(
	provider: OAuthProvider,
	origin: string
): { url: string; state: string; codeVerifier: string | null } | null {
	const env = getServerEnv();
	const state = crypto.randomBytes(20).toString('base64url');
	const redirectUri = getCallbackUrl(provider, origin);

	if (provider === 'google') {
		if (!env.googleClientId || !env.googleClientSecret) return null;
		const pkce = generatePkcePair();
		const params = new URLSearchParams({
			client_id: env.googleClientId,
			redirect_uri: redirectUri,
			response_type: 'code',
			scope: 'openid email profile',
			state,
			code_challenge: pkce.challenge,
			code_challenge_method: 'S256',
			access_type: 'online',
			prompt: 'select_account'
		});
		return {
			url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
			state,
			codeVerifier: pkce.verifier
		};
	}

	if (provider === 'facebook') {
		if (!env.facebookClientId || !env.facebookClientSecret) return null;
		const params = new URLSearchParams({
			client_id: env.facebookClientId,
			redirect_uri: redirectUri,
			response_type: 'code',
			scope: 'email,public_profile',
			state
		});
		return {
			url: `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`,
			state,
			codeVerifier: null
		};
	}

	if (!env.githubClientId || !env.githubClientSecret) return null;
	const params = new URLSearchParams({
		client_id: env.githubClientId,
		redirect_uri: redirectUri,
		scope: 'read:user user:email',
		state
	});
	return {
		url: `https://github.com/login/oauth/authorize?${params.toString()}`,
		state,
		codeVerifier: null
	};
}

export async function exchangeCodeForProfile(
	provider: OAuthProvider,
	code: string,
	origin: string,
	codeVerifier: string | null
): Promise<OAuthProfile> {
	const env = getServerEnv();
	const redirectUri = getCallbackUrl(provider, origin);

	if (provider === 'google') {
		const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				code,
				client_id: env.googleClientId,
				client_secret: env.googleClientSecret,
				redirect_uri: redirectUri,
				grant_type: 'authorization_code',
				...(codeVerifier ? { code_verifier: codeVerifier } : {})
			})
		});
		if (!tokenResp.ok) {
			throw new Error(`Google token exchange failed (${tokenResp.status}).`);
		}
		const tokenData = (await tokenResp.json()) as { access_token?: string };
		const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
			headers: { Authorization: `Bearer ${tokenData.access_token}` }
		});
		if (!profileResp.ok) throw new Error('Failed to fetch Google userinfo.');
		const userinfo = (await profileResp.json()) as {
			sub: string;
			email: string;
			name?: string;
			picture?: string;
		};
		return {
			provider: 'google',
			providerAccountId: userinfo.sub,
			email: userinfo.email,
			name: userinfo.name || userinfo.email.split('@')[0] || 'Google User',
			avatarUrl: userinfo.picture || null
		};
	}

	if (provider === 'facebook') {
		const tokenUrl = new URL('https://graph.facebook.com/v20.0/oauth/access_token');
		tokenUrl.searchParams.set('client_id', env.facebookClientId);
		tokenUrl.searchParams.set('client_secret', env.facebookClientSecret);
		tokenUrl.searchParams.set('redirect_uri', redirectUri);
		tokenUrl.searchParams.set('code', code);

		const tokenResp = await fetch(tokenUrl);
		if (!tokenResp.ok) {
			throw new Error(`Facebook token exchange failed (${tokenResp.status}).`);
		}
		const tokenData = (await tokenResp.json()) as { access_token?: string };
		const meUrl = new URL('https://graph.facebook.com/me');
		meUrl.searchParams.set('fields', 'id,name,email,picture.type(large)');
		meUrl.searchParams.set('access_token', tokenData.access_token ?? '');

		const meResp = await fetch(meUrl);
		if (!meResp.ok) throw new Error('Failed to fetch Facebook profile.');
		const fb = (await meResp.json()) as {
			id: string;
			name?: string;
			email?: string;
			picture?: { data?: { url?: string } };
		};
		return {
			provider: 'facebook',
			providerAccountId: fb.id,
			email: fb.email || `fb_${fb.id}@users.perkfold.local`,
			name: fb.name || 'Facebook User',
			avatarUrl: fb.picture?.data?.url || null
		};
	}

	const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json'
		},
		body: JSON.stringify({
			client_id: env.githubClientId,
			client_secret: env.githubClientSecret,
			code,
			redirect_uri: redirectUri
		})
	});
	if (!tokenResp.ok) throw new Error(`GitHub token exchange failed (${tokenResp.status}).`);
	const tokenData = (await tokenResp.json()) as { access_token?: string };
	if (!tokenData.access_token) throw new Error('GitHub access_token missing.');

	const ghHeaders = {
		Authorization: `Bearer ${tokenData.access_token}`,
		Accept: 'application/vnd.github+json',
		'User-Agent': 'perkfold-cloud-oauth'
	};
	const userResp = await fetch('https://api.github.com/user', { headers: ghHeaders });
	if (!userResp.ok) throw new Error('Failed to fetch GitHub user.');
	const ghUser = (await userResp.json()) as {
		id: number;
		login: string;
		name?: string;
		email?: string;
		avatar_url?: string;
	};

	let email = ghUser.email;
	if (!email) {
		const emailsResp = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
		if (emailsResp.ok) {
			const emails = (await emailsResp.json()) as Array<{
				email: string;
				primary: boolean;
				verified: boolean;
			}>;
			email =
				emails.find((e) => e.primary && e.verified)?.email ||
				emails.find((e) => e.verified)?.email ||
				emails[0]?.email;
		}
	}

	return {
		provider: 'github',
		providerAccountId: String(ghUser.id),
		email: email || `${ghUser.login}@users.noreply.github.com`,
		name: ghUser.name || ghUser.login,
		avatarUrl: ghUser.avatar_url || null
	};
}
