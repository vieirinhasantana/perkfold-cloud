import type { OAuthProvider, OAuthProviderStatus } from '../domain/types.ts';

export const SESSION_COOKIE_NAME = 'pf_session';
export const OAUTH_STATE_COOKIE = 'pf_oauth_state';
export const OTP_COOKIE_NAME = 'pf_otp';
export const OTP_TTL_SECONDS = 600;
export const OTP_MAX_ATTEMPTS = 5;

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
	githubClientId: string;
	githubClientSecret: string;
	smtpHost: string;
	smtpPort: number;
	smtpSecure: boolean;
	smtpUser: string;
	smtpPass: string;
	mailFrom: string;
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
		githubClientId: process.env.GITHUB_CLIENT_ID || '',
		githubClientSecret: process.env.GITHUB_CLIENT_SECRET || '',
		smtpHost: process.env.SMTP_HOST || '',
		smtpPort: Number(process.env.SMTP_PORT || 587),
		smtpSecure: process.env.SMTP_SECURE === 'true',
		smtpUser: process.env.SMTP_USER || '',
		smtpPass: process.env.SMTP_PASS || '',
		mailFrom: process.env.MAIL_FROM || 'Perkfold <no-reply@perkfold.dev>'
	};
}

export function isOAuthProviderConfigured(provider: OAuthProvider): boolean {
	const env = getServerEnv();
	if (provider === 'google') return Boolean(env.googleClientId && env.googleClientSecret);
	return Boolean(env.githubClientId && env.githubClientSecret);
}

export function getConfiguredOAuthProviders(): OAuthProviderStatus {
	return {
		google: isOAuthProviderConfigured('google'),
		github: isOAuthProviderConfigured('github')
	};
}

export function isEmailDeliveryConfigured(): boolean {
	return Boolean(getServerEnv().smtpHost);
}
