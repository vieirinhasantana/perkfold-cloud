import crypto from 'node:crypto';
import { getServerEnv } from './env.ts';

let _ephemeralDevKey: Buffer | null = null;

function getAesKey(): Buffer {
	const env = getServerEnv();
	const raw = env.encryptionKey.trim();
	if (!raw) {
		if (env.nodeEnv === 'production') {
			throw new Error('ENCRYPTION_KEY environment variable is required in production.');
		}
		if (!_ephemeralDevKey) {
			_ephemeralDevKey = crypto.randomBytes(32);
			console.warn(
				'[perkfold-cloud] ENCRYPTION_KEY is not set. Using an ephemeral runtime key for development only. Set ENCRYPTION_KEY in .env.'
			);
		}
		return _ephemeralDevKey;
	}
	if (/^[0-9a-fA-F]{64}$/.test(raw)) {
		return Buffer.from(raw, 'hex');
	}
	return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export function hashPassword(password: string): string {
	if (password.length < 8) {
		throw new Error('Password must be at least 8 characters long.');
	}
	const salt = crypto.randomBytes(16);
	const derived = crypto.scryptSync(password, salt, 64);
	return `scrypt:${salt.toString('hex')}:${derived.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
	const parts = storedHash.split(':');
	if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
	const [, saltHex, expectedHex] = parts;
	if (!saltHex || !expectedHex) return false;
	try {
		const salt = Buffer.from(saltHex, 'hex');
		const expected = Buffer.from(expectedHex, 'hex');
		const derived = crypto.scryptSync(password, salt, expected.length);
		return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
	} catch {
		return false;
	}
}

/**
 * Encrypts a BYO credential or webhook secret at rest using AES-256-GCM.
 */
export function encryptSecret(plaintext: string): string {
	const key = getAesKey();
	const iv = crypto.randomBytes(12);
	const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
	const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
	const tag = cipher.getAuthTag();
	return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptSecret(ciphertext: string): string {
	const parts = ciphertext.split(':');
	if (parts.length !== 4 || parts[0] !== 'v1') {
		throw new Error('Invalid encrypted secret format.');
	}
	const [, ivB64, tagB64, dataB64] = parts;
	const key = getAesKey();
	const iv = Buffer.from(ivB64, 'base64url');
	const tag = Buffer.from(tagB64, 'base64url');
	const data = Buffer.from(dataB64, 'base64url');
	const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
	decipher.setAuthTag(tag);
	return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

export function maskSecret(plaintext: string): string {
	const trimmed = plaintext.trim();
	if (trimmed.length <= 8) return '••••••••';
	return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function generateSecureToken(prefix = ''): string {
	const raw = crypto.randomBytes(24).toString('base64url');
	return prefix ? `${prefix}${raw}` : raw;
}

export function sha256Hex(value: string): string {
	return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function hmacSha256Hex(secret: string, payload: string): string {
	return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}
