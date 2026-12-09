import type { OAuthProvider, OAuthProviderStatus } from '../domain/types.ts';

export const SESSION_COOKIE_NAME = 'pf_session';
export const OAUTH_STATE_COOKIE = 'pf_oauth_state';

export interface ServerEnv {
	nodeEnv: string;
	appOrigin: string;
	databasePath: string;
	encryptionKey: string;
	allowDemoLogin: boolean;
	perkfoldCoreUrl: string;
	perkfoldCoreToken: string;
	googleClientId: string;
	googleClientSecret: string;
	facebookClientId: string;
	facebookClientSecret: string;
	githubClientId: string;
	githubClientSecret: string;
}

export function getServerEnv(): ServerEnv {
	const nodeEnv = process.env.NODE_ENV || 'development';
	return {
		nodeEnv,
		appOrigin: (process.env.APP_ORIGIN || 'http://localhost:5173').replace(/\/$/, ''),
		databasePath: process.env.DATABASE_PATH || './data/perkfold-cloud.db',
		encryptionKey: process.env.ENCRYPTION_KEY || '',
		allowDemoLogin: process.env.ALLOW_DEMO_LOGIN !== 'false',
		perkfoldCoreUrl: (process.env.PERKFOLD_CORE_URL || 'http://localhost:8000').replace(/\/$/, ''),
		perkfoldCoreToken: process.env.PERKFOLD_CORE_TOKEN || '',
		googleClientId: process.env.GOOGLE_CLIENT_ID || '',
		googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
		facebookClientId: process.env.FACEBOOK_CLIENT_ID || '',
		facebookClientSecret: process.env.FACEBOOK_CLIENT_SECRET || '',
		githubClientId: process.env.GITHUB_CLIENT_ID || '',
		githubClientSecret: process.env.GITHUB_CLIENT_SECRET || ''
	};
}

export function isOAuthProviderConfigured(provider: OAuthProvider): boolean {
	const env = getServerEnv();
	if (provider === 'google') return Boolean(env.googleClientId && env.googleClientSecret);
	if (provider === 'facebook') return Boolean(env.facebookClientId && env.facebookClientSecret);
	return Boolean(env.githubClientId && env.githubClientSecret);
}

export function getConfiguredOAuthProviders(): OAuthProviderStatus {
	return {
		google: isOAuthProviderConfigured('google'),
		facebook: isOAuthProviderConfigured('facebook'),
		github: isOAuthProviderConfigured('github')
	};
}
