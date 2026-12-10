export type FieldErrors = Record<string, string>;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | null {
	const email = value.trim();
	if (!email) return 'Email is required.';
	if (email.length > 254) return 'Email is too long.';
	if (!EMAIL_RE.test(email)) return 'Enter a valid email address.';
	return null;
}

export function validatePassword(value: string, opts: { forLogin?: boolean } = {}): string | null {
	if (!value) return 'Password is required.';
	if (opts.forLogin) return null;
	if (value.length < 8) return 'Password must be at least 8 characters.';
	if (value.length > 128) return 'Password must be at most 128 characters.';
	if (!/[A-Za-z]/.test(value)) return 'Password must include at least one letter.';
	if (!/[0-9]/.test(value)) return 'Password must include at least one number.';
	return null;
}

export function validateName(value: string): string | null {
	const name = value.trim();
	if (!name) return 'Full name is required.';
	if (name.length < 2) return 'Name must be at least 2 characters.';
	if (name.length > 80) return 'Name must be at most 80 characters.';
	return null;
}

export function validateLogin(input: { email: string; password: string }): FieldErrors {
	const errors: FieldErrors = {};
	const emailError = validateEmail(input.email);
	if (emailError) errors.email = emailError;
	const passwordError = validatePassword(input.password, { forLogin: true });
	if (passwordError) errors.password = passwordError;
	return errors;
}

export function validateRegister(input: {
	name: string;
	email: string;
	password: string;
	confirmPassword?: string;
}): FieldErrors {
	const errors: FieldErrors = {};
	const nameError = validateName(input.name);
	if (nameError) errors.name = nameError;
	const emailError = validateEmail(input.email);
	if (emailError) errors.email = emailError;
	const passwordError = validatePassword(input.password);
	if (passwordError) errors.password = passwordError;
	if (typeof input.confirmPassword === 'string' && input.password !== input.confirmPassword) {
		errors.confirmPassword = 'Passwords do not match.';
	}
	return errors;
}

export function validateOtpCode(value: string): string | null {
	const code = value.trim();
	if (!code) return 'Enter the 6-digit code.';
	if (!/^\d{6}$/.test(code)) return 'The code must be exactly 6 digits.';
	return null;
}

/** Ensures a post-login redirect stays on-site. */
export function safeNextPath(next: string | null | undefined): string {
	if (!next || !next.startsWith('/') || next.startsWith('//')) return '/app';
	return next;
}

/** Masks an email for display, e.g. jane@example.com -> j***@example.com */
export function maskEmail(email: string): string {
	const at = email.indexOf('@');
	if (at <= 0) return 'your email';
	const name = email.slice(0, at);
	const domain = email.slice(at);
	const keep = name.slice(0, 1);
	return `${keep}${'*'.repeat(Math.max(1, Math.min(name.length - 1, 3)))}${domain}`;
}

const PRIVATE_HOST_PATTERNS = [
	/^localhost$/i,
	/^127\./,
	/^10\./,
	/^192\.168\./,
	/^169\.254\./,
	/^0\./,
	/^172\.(1[6-9]|2\d|3[01])\./,
	/^\[?::1\]?$/,
	/\.local$/i,
	/\.internal$/i
];

/**
 * Validates outbound webhook / connector URLs with SSRF guardrails.
 */
export function validateWebhookUrl(
	raw: string,
	opts: { allowHttpInDev?: boolean } = {}
): string | null {
	const trimmed = raw.trim();
	if (!trimmed) return 'Webhook URL is required.';
	if (trimmed.length > 500) return 'URL is too long.';

	let parsed: URL;
	try {
		parsed = new URL(trimmed);
	} catch {
		return 'Enter a valid URL (e.g. https://hooks.slack.com/services/...).';
	}

	const isProd = process.env.NODE_ENV === 'production';
	const allowedProtocols = opts.allowHttpInDev && !isProd ? ['https:', 'http:'] : ['https:'];
	if (!allowedProtocols.includes(parsed.protocol)) {
		return 'Webhook URL must use HTTPS.';
	}

	if (isProd && PRIVATE_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) {
		return 'Private or loopback hostnames are not allowed in production.';
	}

	return null;
}

export const ALLOWED_CONNECTOR_TYPES = new Set([
	'stripe',
	'pix',
	'evm_crypto',
	'paypal',
	'brex',
	'ramp',
	'webhook'
]);

export const ALLOWED_AUTH_TYPES = new Set([
	'bearer',
	'header',
	'hmac_sha256',
	'oauth2',
	'api_key',
	'private_key'
]);

export const ALLOWED_ALERT_EVENTS = new Set([
	'payment.blocked',
	'payment.pending_approval',
	'payment.tamper_blocked',
	'kill_switch.changed'
]);

