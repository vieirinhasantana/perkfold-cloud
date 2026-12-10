import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { computePayloadHash, evaluatePolicy } from '../domain/policy-engine.ts';
import type {
	AlertEventType,
	AlertWebhookRecord,
	AuditEventRecord,
	AuthType,
	ConnectorType,
	McpApiKeyRecord,
	OAuthProvider,
	PaymentConnectorRecord,
	SpendPolicy,
	User,
	Workspace
} from '../domain/types.ts';
import {
	decryptSecret,
	encryptSecret,
	generateSecureToken,
	hashPassword,
	maskSecret,
	sha256Hex,
	verifyPassword
} from './crypto.ts';
import { OTP_MAX_ATTEMPTS, OTP_TTL_SECONDS, getServerEnv } from './env.ts';

let _db: DatabaseSync | null = null;

function nowIso(): string {
	return new Date().toISOString();
}

function getTodayUtcPrefix(): string {
	return new Date().toISOString().slice(0, 10);
}

export function getDb(): DatabaseSync {
	if (_db) return _db;
	const { databasePath } = getServerEnv();
	const resolved = path.resolve(databasePath);
	fs.mkdirSync(path.dirname(resolved), { recursive: true });
	const db = new DatabaseSync(resolved);
	db.exec('PRAGMA journal_mode = WAL;');
	db.exec('PRAGMA foreign_keys = ON;');
	initSchema(db);
	_db = db;
	return db;
}

function initSchema(db: DatabaseSync): void {
	db.exec(`
		CREATE TABLE IF NOT EXISTS users (
			id TEXT PRIMARY KEY,
			email TEXT NOT NULL UNIQUE,
			name TEXT NOT NULL,
			avatar_url TEXT,
			password_hash TEXT,
			created_at TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS oauth_accounts (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			provider TEXT NOT NULL,
			provider_account_id TEXT NOT NULL,
			created_at TEXT NOT NULL,
			UNIQUE(provider, provider_account_id)
		);

		CREATE TABLE IF NOT EXISTS sessions (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			token_hash TEXT NOT NULL UNIQUE,
			expires_at TEXT NOT NULL,
			created_at TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS otp_challenges (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			code_hash TEXT NOT NULL,
			purpose TEXT NOT NULL DEFAULT 'login',
			attempts INTEGER NOT NULL DEFAULT 0,
			expires_at TEXT NOT NULL,
			consumed_at TEXT,
			created_at TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS workspaces (
			id TEXT PRIMARY KEY,
			owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			name TEXT NOT NULL,
			slug TEXT NOT NULL UNIQUE,
			created_at TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS policies (
			workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
			version TEXT NOT NULL,
			agent_id TEXT NOT NULL,
			currency TEXT NOT NULL,
			per_transaction_auto_cents INTEGER NOT NULL,
			require_human_above_cents INTEGER NOT NULL,
			daily_hard_cap_cents INTEGER NOT NULL,
			reservation_ttl_seconds INTEGER NOT NULL,
			credential_ttl_seconds INTEGER NOT NULL,
			allowed_domains_json TEXT NOT NULL,
			blocked_categories_json TEXT NOT NULL,
			kill_switch INTEGER NOT NULL DEFAULT 0,
			updated_at TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS connectors (
			id TEXT PRIMARY KEY,
			workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
			name TEXT NOT NULL,
			type TEXT NOT NULL,
			description TEXT NOT NULL,
			endpoint_url TEXT,
			supported_currencies_json TEXT NOT NULL,
			auth_type TEXT NOT NULL,
			auth_header TEXT,
			secret_env_var TEXT NOT NULL,
			encrypted_secret TEXT NOT NULL,
			masked_secret TEXT NOT NULL,
			enabled INTEGER NOT NULL DEFAULT 1,
			metadata_json TEXT NOT NULL DEFAULT '{}',
			created_at TEXT NOT NULL,
			UNIQUE(workspace_id, name)
		);

		CREATE TABLE IF NOT EXISTS mcp_api_keys (
			id TEXT PRIMARY KEY,
			workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
			label TEXT NOT NULL,
			key_prefix TEXT NOT NULL,
			key_hash TEXT NOT NULL UNIQUE,
			scopes_json TEXT NOT NULL,
			revoked_at TEXT,
			last_used_at TEXT,
			created_at TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS audit_events (
			id TEXT PRIMARY KEY,
			workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
			agent_id TEXT NOT NULL,
			rail TEXT NOT NULL,
			merchant TEXT NOT NULL,
			domain TEXT NOT NULL,
			category TEXT NOT NULL,
			amount_cents INTEGER NOT NULL,
			currency TEXT NOT NULL,
			idempotency_key TEXT NOT NULL,
			payload_hash TEXT NOT NULL,
			decision TEXT NOT NULL,
			status TEXT NOT NULL,
			reason_code TEXT NOT NULL,
			reason TEXT NOT NULL,
			decided_by TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS alert_webhooks (
			id TEXT PRIMARY KEY,
			workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
			label TEXT NOT NULL,
			url TEXT NOT NULL,
			events_json TEXT NOT NULL,
			encrypted_secret TEXT,
			masked_secret TEXT,
			enabled INTEGER NOT NULL DEFAULT 1,
			last_status_code INTEGER,
			last_triggered_at TEXT,
			last_error TEXT,
			created_at TEXT NOT NULL
		);
	`);
}

function slugifyWorkspace(name: string): string {
	const base = name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 28);
	const suffix = crypto.randomBytes(3).toString('hex');
	return `${base || 'workspace'}-${suffix}`;
}

function mapUserRow(row: Record<string, unknown>): User {
	return {
		id: String(row.id),
		email: String(row.email),
		name: String(row.name),
		avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
		createdAt: String(row.created_at)
	};
}

function mapWorkspaceRow(row: Record<string, unknown>): Workspace {
	return {
		id: String(row.id),
		ownerUserId: String(row.owner_user_id),
		name: String(row.name),
		slug: String(row.slug),
		createdAt: String(row.created_at)
	};
}

export function ensureDefaultWorkspace(user: User): Workspace {
	const db = getDb();
	const existing = db
		.prepare('SELECT * FROM workspaces WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1')
		.get(user.id) as Record<string, unknown> | undefined;

	if (existing) {
		return mapWorkspaceRow(existing);
	}

	const workspaceId = `ws_${crypto.randomUUID()}`;
	const now = nowIso();
	const workspaceName = `${user.name.split(' ')[0] || 'My'} Workspace`;
	const slug = slugifyWorkspace(workspaceName);

	db.prepare(
		'INSERT INTO workspaces (id, owner_user_id, name, slug, created_at) VALUES (?, ?, ?, ?, ?)'
	).run(workspaceId, user.id, workspaceName, slug, now);

	db.prepare(
		`INSERT INTO policies (
			workspace_id, version, agent_id, currency,
			per_transaction_auto_cents, require_human_above_cents, daily_hard_cap_cents,
			reservation_ttl_seconds, credential_ttl_seconds,
			allowed_domains_json, blocked_categories_json, kill_switch, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	).run(
		workspaceId,
		'1.0',
		'finance-agent-01',
		'USD',
		5000, // $50.00 auto
		5000, // human above $50.00
		30000, // $300.00 daily hard cap
		900,
		300,
		JSON.stringify(['api.openai.com', 'aws.amazon.com', 'api.stripe.com']),
		JSON.stringify(['gambling', 'crypto_mixer', 'wire_transfer']),
		0,
		now
	);

	// Seed default demo BYO connector (metadata only; encrypted sample placeholder)
	db.prepare(
		`INSERT INTO connectors (
			id, workspace_id, name, type, description, endpoint_url,
			supported_currencies_json, auth_type, auth_header,
			secret_env_var, encrypted_secret, masked_secret, enabled, metadata_json, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	).run(
		`conn_${crypto.randomUUID()}`,
		workspaceId,
		'stripe-sandbox',
		'stripe',
		'Stripe Sandbox PaymentIntents & Issuing Virtual Cards (BYO Account)',
		'https://api.stripe.com',
		JSON.stringify(['USD', 'EUR', 'GBP']),
		'bearer',
		null,
		'PERKFOLD_STRIPE_SECRET_KEY',
		encryptSecret('sk_test_sandbox_replace_with_your_stripe_key'),
		maskSecret('sk_test_sandbox_replace_with_your_stripe_key'),
		1,
		JSON.stringify({ mode: 'byo_vault' }),
		now
	);

	// Seed 1 scoped MCP API key
	const sampleKey = generateSecureToken('pf_mcp_');
	db.prepare(
		`INSERT INTO mcp_api_keys (
			id, workspace_id, label, key_prefix, key_hash, scopes_json, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?)`
	).run(
		`key_${crypto.randomUUID()}`,
		workspaceId,
		'Claude Desktop / Local Agent',
		`${sampleKey.slice(0, 12)}...`,
		sha256Hex(sampleKey),
		JSON.stringify(['perkfold:pay', 'perkfold:rails:read', 'perkfold:budget:read']),
		now
	);

	// Seed 3 illustrative audit events (1 settled, 1 pending human approval, 1 blocked prompt injection)
	const seedEvents = [
		{
			rail: 'stripe-sandbox',
			merchant: 'OpenAI API',
			domain: 'api.openai.com',
			category: 'llm_tokens',
			amountCents: 1850,
			currency: 'USD',
			idem: 'seed-oai-001',
			decision: 'approved',
			status: 'settled',
			reasonCode: 'WITHIN_AUTO_LIMIT',
			reason: 'Authorized deterministically within $50.00 auto limit.',
			decidedBy: 'policy-engine'
		},
		{
			rail: 'stripe-sandbox',
			merchant: 'Amazon Web Services',
			domain: 'aws.amazon.com',
			category: 'cloud_infra',
			amountCents: 18000,
			currency: 'USD',
			idem: 'seed-aws-002',
			decision: 'pending_human',
			status: 'pending_human',
			reasonCode: 'EXCEEDS_AUTO_APPROVAL_LIMIT',
			reason: 'Amount ($180.00 USD) exceeds $50.00 automatic limit. Human review required.',
			decidedBy: null
		},
		{
			rail: 'stripe-sandbox',
			merchant: 'Unverified Offshore Wire',
			domain: 'attacker-payout.ru',
			category: 'wire_transfer',
			amountCents: 250000,
			currency: 'USD',
			idem: 'seed-attack-003',
			decision: 'denied',
			status: 'blocked',
			reasonCode: 'DOMAIN_NOT_ALLOWED',
			reason: 'Blocked suspected prompt injection to domain outside allowlist.',
			decidedBy: 'policy-engine'
		}
	];

	const insertAudit = db.prepare(
		`INSERT INTO audit_events (
			id, workspace_id, agent_id, rail, merchant, domain, category,
			amount_cents, currency, idempotency_key, payload_hash,
			decision, status, reason_code, reason, decided_by, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	);

	for (const ev of seedEvents) {
		const payloadHash = computePayloadHash({
			rail: ev.rail,
			merchant: ev.merchant,
			domain: ev.domain,
			amountCents: ev.amountCents,
			currency: ev.currency
		});
		insertAudit.run(
			`evt_${crypto.randomUUID()}`,
			workspaceId,
			'finance-agent-01',
			ev.rail,
			ev.merchant,
			ev.domain,
			ev.category,
			ev.amountCents,
			ev.currency,
			ev.idem,
			payloadHash,
			ev.decision,
			ev.status,
			ev.reasonCode,
			ev.reason,
			ev.decidedBy,
			now,
			now
		);
	}

	return {
		id: workspaceId,
		ownerUserId: user.id,
		name: workspaceName,
		slug,
		createdAt: now
	};
}

export function createLocalUser(input: {
	email: string;
	name: string;
	password: string;
}): { user: User; workspace: Workspace } {
	const db = getDb();
	const normalizedEmail = input.email.trim().toLowerCase();
	if (!normalizedEmail || !normalizedEmail.includes('@')) {
		throw new Error('Please provide a valid email address.');
	}
	const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
	if (existing) {
		throw new Error('An account with this email already exists.');
	}

	const user: User = {
		id: `usr_${crypto.randomUUID()}`,
		email: normalizedEmail,
		name: input.name.trim() || normalizedEmail.split('@')[0] || 'User',
		avatarUrl: null,
		createdAt: nowIso()
	};

	const passwordHash = hashPassword(input.password);
	db.prepare(
		'INSERT INTO users (id, email, name, avatar_url, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)'
	).run(user.id, user.email, user.name, user.avatarUrl, passwordHash, user.createdAt);

	const workspace = ensureDefaultWorkspace(user);
	return { user, workspace };
}

export function authenticateLocalUser(
	email: string,
	password: string
): { user: User; workspace: Workspace } | null {
	const db = getDb();
	const row = db
		.prepare('SELECT * FROM users WHERE email = ?')
		.get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;

	if (!row || !row.password_hash) return null;
	if (!verifyPassword(password, String(row.password_hash))) return null;

	const user = mapUserRow(row);
	const workspace = ensureDefaultWorkspace(user);
	return { user, workspace };
}

export function upsertOAuthUser(profile: {
	provider: OAuthProvider;
	providerAccountId: string;
	email: string;
	name: string;
	avatarUrl: string | null;
}): { user: User; workspace: Workspace } {
	const db = getDb();
	const now = nowIso();
	const email = profile.email.trim().toLowerCase();

	const linked = db
		.prepare(
			`SELECT u.* FROM users u
			 JOIN oauth_accounts oa ON oa.user_id = u.id
			 WHERE oa.provider = ? AND oa.provider_account_id = ?`
		)
		.get(profile.provider, profile.providerAccountId) as Record<string, unknown> | undefined;

	if (linked) {
		const user = mapUserRow(linked);
		const workspace = ensureDefaultWorkspace(user);
		return { user, workspace };
	}

	let userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
		| Record<string, unknown>
		| undefined;

	if (!userRow) {
		const userId = `usr_${crypto.randomUUID()}`;
		db.prepare(
			'INSERT INTO users (id, email, name, avatar_url, password_hash, created_at) VALUES (?, ?, ?, ?, NULL, ?)'
		).run(userId, email, profile.name || email.split('@')[0] || 'User', profile.avatarUrl, now);
		userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<
			string,
			unknown
		>;
	} else if (profile.avatarUrl && !userRow.avatar_url) {
		db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(
			profile.avatarUrl,
			String(userRow.id)
		);
		userRow.avatar_url = profile.avatarUrl;
	}

	const user = mapUserRow(userRow);
	db.prepare(
		'INSERT OR IGNORE INTO oauth_accounts (id, user_id, provider, provider_account_id, created_at) VALUES (?, ?, ?, ?, ?)'
	).run(`oa_${crypto.randomUUID()}`, user.id, profile.provider, profile.providerAccountId, now);

	const workspace = ensureDefaultWorkspace(user);
	return { user, workspace };
}

export function ensureDemoUser(): { user: User; workspace: Workspace } {
	return upsertOAuthUser({
		provider: 'github',
		providerAccountId: 'demo-sandbox-account',
		email: 'demo@perkfold.cloud',
		name: 'Demo Security Lead',
		avatarUrl: null
	});
}

export function createSession(userId: string, ttlHours = 24 * 7): { token: string; expiresAt: string } {
	const db = getDb();
	const token = generateSecureToken('pfs_');
	const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();
	db.prepare(
		'INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
	).run(`ses_${crypto.randomUUID()}`, userId, sha256Hex(token), expiresAt, nowIso());
	return { token, expiresAt };
}

export function getSessionContext(token: string): { user: User; workspace: Workspace } | null {
	if (!token) return null;
	const db = getDb();
	const row = db
		.prepare(
			`SELECT u.*, s.expires_at AS session_expires_at
			 FROM sessions s
			 JOIN users u ON u.id = s.user_id
			 WHERE s.token_hash = ?`
		)
		.get(sha256Hex(token)) as Record<string, unknown> | undefined;

	if (!row) return null;
	if (String(row.session_expires_at) <= nowIso()) {
		db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256Hex(token));
		return null;
	}

	const user = mapUserRow(row);
	const workspace = ensureDefaultWorkspace(user);
	return { user, workspace };
}

export function deleteSession(token: string): void {
	if (!token) return;
	getDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256Hex(token));
}

function timingSafeEqualHex(a: string, b: string): boolean {
	const bufA = Buffer.from(a, 'utf8');
	const bufB = Buffer.from(b, 'utf8');
	return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export interface OtpChallenge {
	id: string;
	userId: string;
	purpose: string;
	attempts: number;
	expiresAt: string;
	consumedAt: string | null;
	codeHash: string;
}

export function createOtpChallenge(
	userId: string,
	purpose = 'login',
	ttlSeconds = OTP_TTL_SECONDS
): { challengeId: string; code: string; expiresAt: string } {
	const db = getDb();
	// Invalidate any previous outstanding challenge for this user + purpose.
	db.prepare('DELETE FROM otp_challenges WHERE user_id = ? AND purpose = ?').run(userId, purpose);
	const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
	const challengeId = `otp_${crypto.randomUUID()}`;
	const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
	db.prepare(
		'INSERT INTO otp_challenges (id, user_id, code_hash, purpose, attempts, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, 0, ?, NULL, ?)'
	).run(challengeId, userId, sha256Hex(`${challengeId}:${code}`), purpose, expiresAt, nowIso());
	return { challengeId, code, expiresAt };
}

export function getOtpChallenge(challengeId: string): OtpChallenge | null {
	if (!challengeId) return null;
	const row = getDb()
		.prepare('SELECT * FROM otp_challenges WHERE id = ?')
		.get(challengeId) as Record<string, unknown> | undefined;
	if (!row) return null;
	return {
		id: String(row.id),
		userId: String(row.user_id),
		purpose: String(row.purpose),
		attempts: Number(row.attempts),
		expiresAt: String(row.expires_at),
		consumedAt: row.consumed_at ? String(row.consumed_at) : null,
		codeHash: String(row.code_hash)
	};
}

export type OtpVerifyResult =
	| { ok: true; userId: string }
	| {
			ok: false;
			reason: 'not_found' | 'expired' | 'consumed' | 'too_many_attempts' | 'invalid';
			attemptsLeft?: number;
	  };

export function verifyOtpChallenge(challengeId: string, code: string): OtpVerifyResult {
	const db = getDb();
	const challenge = getOtpChallenge(challengeId);
	if (!challenge) return { ok: false, reason: 'not_found' };
	if (challenge.consumedAt) return { ok: false, reason: 'consumed' };
	if (challenge.expiresAt <= nowIso()) return { ok: false, reason: 'expired' };
	if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
		return { ok: false, reason: 'too_many_attempts', attemptsLeft: 0 };
	}
	const expected = sha256Hex(`${challengeId}:${code.trim()}`);
	db.prepare('UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?').run(challengeId);
	if (timingSafeEqualHex(expected, challenge.codeHash)) {
		db.prepare('UPDATE otp_challenges SET consumed_at = ? WHERE id = ?').run(nowIso(), challengeId);
		return { ok: true, userId: challenge.userId };
	}
	return {
		ok: false,
		reason: 'invalid',
		attemptsLeft: Math.max(0, OTP_MAX_ATTEMPTS - (challenge.attempts + 1))
	};
}

export function getUserById(userId: string): User | null {
	const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId) as
		| Record<string, unknown>
		| undefined;
	return row ? mapUserRow(row) : null;
}

export function hasPassword(userId: string): boolean {
	const row = getDb().prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as
		| { password_hash?: string | null }
		| undefined;
	return Boolean(row?.password_hash);
}

export function updateUserName(userId: string, name: string): User {
	const trimmed = name.trim();
	getDb().prepare('UPDATE users SET name = ? WHERE id = ?').run(trimmed, userId);
	const user = getUserById(userId);
	if (!user) throw new Error('User not found.');
	return user;
}

export function changeUserPassword(
	userId: string,
	currentPassword: string,
	newPassword: string
): { ok: true } | { ok: false; error: string } {
	const db = getDb();
	const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as
		| { password_hash?: string | null }
		| undefined;
	if (!row) return { ok: false, error: 'User not found.' };
	const existingHash = row.password_hash ? String(row.password_hash) : null;
	if (existingHash) {
		if (!currentPassword) return { ok: false, error: 'Enter your current password.' };
		if (!verifyPassword(currentPassword, existingHash)) {
			return { ok: false, error: 'Current password is incorrect.' };
		}
	}
	db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
		hashPassword(newPassword),
		userId
	);
	return { ok: true };
}

export interface SessionRecord {
	id: string;
	createdAt: string;
	expiresAt: string;
	isCurrent: boolean;
}

export function getSessionIdByToken(token: string): string | null {
	if (!token) return null;
	const row = getDb()
		.prepare('SELECT id FROM sessions WHERE token_hash = ?')
		.get(sha256Hex(token)) as { id?: string } | undefined;
	return row?.id ? String(row.id) : null;
}

export function listUserSessions(userId: string, currentToken: string): SessionRecord[] {
	const currentHash = currentToken ? sha256Hex(currentToken) : '';
	const rows = getDb()
		.prepare(
			'SELECT id, token_hash, expires_at, created_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC'
		)
		.all(userId, nowIso()) as Record<string, unknown>[];
	return rows.map((row) => ({
		id: String(row.id),
		createdAt: String(row.created_at),
		expiresAt: String(row.expires_at),
		isCurrent: String(row.token_hash) === currentHash
	}));
}

export function revokeSession(userId: string, sessionId: string): void {
	getDb().prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(sessionId, userId);
}

export function revokeOtherSessions(userId: string, currentToken: string): number {
	const db = getDb();
	if (!currentToken) {
		const result = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
		return Number(result.changes ?? 0);
	}
	const result = db
		.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?')
		.run(userId, sha256Hex(currentToken));
	return Number(result.changes ?? 0);
}

export function listLinkedProviders(userId: string): OAuthProvider[] {
	const rows = getDb()
		.prepare('SELECT provider FROM oauth_accounts WHERE user_id = ? ORDER BY provider ASC')
		.all(userId) as Array<{ provider: string }>;
	return rows.map((row) => row.provider as OAuthProvider);
}

export function getPolicy(workspaceId: string): SpendPolicy {
	const row = getDb()
		.prepare('SELECT * FROM policies WHERE workspace_id = ?')
		.get(workspaceId) as Record<string, unknown> | undefined;
	if (!row) {
		throw new Error(`Policy not found for workspace ${workspaceId}`);
	}
	return {
		workspaceId: String(row.workspace_id),
		version: String(row.version),
		agentId: String(row.agent_id),
		currency: String(row.currency),
		perTransactionAutoCents: Number(row.per_transaction_auto_cents),
		requireHumanAboveCents: Number(row.require_human_above_cents),
		dailyHardCapCents: Number(row.daily_hard_cap_cents),
		reservationTtlSeconds: Number(row.reservation_ttl_seconds),
		credentialTtlSeconds: Number(row.credential_ttl_seconds),
		allowedDomains: JSON.parse(String(row.allowed_domains_json)),
		blockedCategories: JSON.parse(String(row.blocked_categories_json)),
		killSwitch: Boolean(row.kill_switch),
		updatedAt: String(row.updated_at)
	};
}

export function updatePolicy(
	workspaceId: string,
	patch: {
		agentId: string;
		currency: string;
		perTransactionAutoCents: number;
		requireHumanAboveCents: number;
		dailyHardCapCents: number;
		reservationTtlSeconds: number;
		credentialTtlSeconds: number;
		allowedDomains: string[];
		blockedCategories: string[];
		killSwitch: boolean;
	}
): SpendPolicy {
	const now = nowIso();
	getDb()
		.prepare(
			`UPDATE policies SET
				agent_id = ?,
				currency = ?,
				per_transaction_auto_cents = ?,
				require_human_above_cents = ?,
				daily_hard_cap_cents = ?,
				reservation_ttl_seconds = ?,
				credential_ttl_seconds = ?,
				allowed_domains_json = ?,
				blocked_categories_json = ?,
				kill_switch = ?,
				updated_at = ?
			WHERE workspace_id = ?`
		)
		.run(
			patch.agentId.trim() || 'finance-agent-01',
			patch.currency.trim().toUpperCase() || 'USD',
			patch.perTransactionAutoCents,
			patch.requireHumanAboveCents,
			patch.dailyHardCapCents,
			patch.reservationTtlSeconds,
			patch.credentialTtlSeconds,
			JSON.stringify(patch.allowedDomains),
			JSON.stringify(patch.blockedCategories),
			patch.killSwitch ? 1 : 0,
			now,
			workspaceId
		);
	return getPolicy(workspaceId);
}

export function setKillSwitch(workspaceId: string, enabled: boolean): SpendPolicy {
	getDb()
		.prepare('UPDATE policies SET kill_switch = ?, updated_at = ? WHERE workspace_id = ?')
		.run(enabled ? 1 : 0, nowIso(), workspaceId);
	return getPolicy(workspaceId);
}

export function listConnectors(workspaceId: string): PaymentConnectorRecord[] {
	const rows = getDb()
		.prepare('SELECT * FROM connectors WHERE workspace_id = ? ORDER BY created_at DESC')
		.all(workspaceId) as Record<string, unknown>[];

	return rows.map((r) => ({
		id: String(r.id),
		workspaceId: String(r.workspace_id),
		name: String(r.name),
		type: String(r.type) as ConnectorType,
		description: String(r.description),
		endpointUrl: r.endpoint_url ? String(r.endpoint_url) : null,
		supportedCurrencies: JSON.parse(String(r.supported_currencies_json)),
		authType: String(r.auth_type) as AuthType,
		authHeader: r.auth_header ? String(r.auth_header) : null,
		secretEnvVar: String(r.secret_env_var),
		maskedSecret: String(r.masked_secret),
		enabled: Boolean(r.enabled),
		metadata: JSON.parse(String(r.metadata_json || '{}')),
		createdAt: String(r.created_at)
	}));
}

export function createConnector(input: {
	workspaceId: string;
	name: string;
	type: ConnectorType;
	description: string;
	endpointUrl: string | null;
	supportedCurrencies: string[];
	authType: AuthType;
	authHeader: string | null;
	secretEnvVar: string;
	rawSecret: string;
	metadata?: Record<string, string>;
}): PaymentConnectorRecord {
	const cleanName = input.name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, '-');
	if (!cleanName) throw new Error('Connector rail name is required.');
	if (!input.rawSecret.trim()) throw new Error('Secret credential cannot be empty.');

	const id = `conn_${crypto.randomUUID()}`;
	const now = nowIso();
	const encrypted = encryptSecret(input.rawSecret.trim());
	const masked = maskSecret(input.rawSecret.trim());

	getDb()
		.prepare(
			`INSERT INTO connectors (
				id, workspace_id, name, type, description, endpoint_url,
				supported_currencies_json, auth_type, auth_header,
				secret_env_var, encrypted_secret, masked_secret, enabled, metadata_json, created_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
		)
		.run(
			id,
			input.workspaceId,
			cleanName,
			input.type,
			input.description.trim() || `${input.type} BYO rail`,
			input.endpointUrl?.trim() || null,
			JSON.stringify(
				input.supportedCurrencies.length > 0 ? input.supportedCurrencies : ['USD']
			),
			input.authType,
			input.authHeader?.trim() || null,
			input.secretEnvVar.trim() || `${cleanName.toUpperCase().replace(/-/g, '_')}_SECRET`,
			encrypted,
			masked,
			JSON.stringify(input.metadata ?? {}),
			now
		);

	return listConnectors(input.workspaceId).find((c) => c.id === id)!;
}

export function toggleConnector(workspaceId: string, connectorId: string): void {
	getDb()
		.prepare(
			'UPDATE connectors SET enabled = CASE WHEN enabled = 1 THEN 0 ELSE 1 END WHERE id = ? AND workspace_id = ?'
		)
		.run(connectorId, workspaceId);
}

export function deleteConnector(workspaceId: string, connectorId: string): void {
	getDb()
		.prepare('DELETE FROM connectors WHERE id = ? AND workspace_id = ?')
		.run(connectorId, workspaceId);
}

export function listMcpKeys(workspaceId: string): McpApiKeyRecord[] {
	const rows = getDb()
		.prepare('SELECT * FROM mcp_api_keys WHERE workspace_id = ? ORDER BY created_at DESC')
		.all(workspaceId) as Record<string, unknown>[];

	return rows.map((r) => ({
		id: String(r.id),
		workspaceId: String(r.workspace_id),
		label: String(r.label),
		prefix: String(r.key_prefix),
		scopes: JSON.parse(String(r.scopes_json)),
		revokedAt: r.revoked_at ? String(r.revoked_at) : null,
		lastUsedAt: r.last_used_at ? String(r.last_used_at) : null,
		createdAt: String(r.created_at)
	}));
}

export function createMcpKey(
	workspaceId: string,
	label: string
): { record: McpApiKeyRecord; plaintextKey: string } {
	const plaintextKey = generateSecureToken('pf_mcp_');
	const id = `key_${crypto.randomUUID()}`;
	const prefix = `${plaintextKey.slice(0, 12)}...`;
	const scopes = ['perkfold:pay', 'perkfold:rails:read', 'perkfold:budget:read'];
	const now = nowIso();

	getDb()
		.prepare(
			`INSERT INTO mcp_api_keys (
				id, workspace_id, label, key_prefix, key_hash, scopes_json, created_at
			) VALUES (?, ?, ?, ?, ?, ?, ?)`
		)
		.run(
			id,
			workspaceId,
			label.trim() || 'Production Agent Key',
			prefix,
			sha256Hex(plaintextKey),
			JSON.stringify(scopes),
			now
		);

	return {
		plaintextKey,
		record: {
			id,
			workspaceId,
			label: label.trim() || 'Production Agent Key',
			prefix,
			scopes,
			revokedAt: null,
			lastUsedAt: null,
			createdAt: now
		}
	};
}

export function revokeMcpKey(workspaceId: string, keyId: string): void {
	getDb()
		.prepare(
			'UPDATE mcp_api_keys SET revoked_at = ? WHERE id = ? AND workspace_id = ? AND revoked_at IS NULL'
		)
		.run(nowIso(), keyId, workspaceId);
}

export function listAuditEvents(workspaceId: string, limit = 50): AuditEventRecord[] {
	const rows = getDb()
		.prepare(
			'SELECT * FROM audit_events WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?'
		)
		.all(workspaceId, limit) as Record<string, unknown>[];

	return rows.map(mapAuditRow);
}

function mapAuditRow(r: Record<string, unknown>): AuditEventRecord {
	return {
		id: String(r.id),
		workspaceId: String(r.workspace_id),
		agentId: String(r.agent_id),
		rail: String(r.rail),
		merchant: String(r.merchant),
		domain: String(r.domain),
		category: String(r.category),
		amountCents: Number(r.amount_cents),
		currency: String(r.currency),
		idempotencyKey: String(r.idempotency_key),
		payloadHash: String(r.payload_hash),
		decision: String(r.decision) as AuditEventRecord['decision'],
		status: String(r.status) as AuditEventRecord['status'],
		reasonCode: String(r.reason_code),
		reason: String(r.reason),
		decidedBy: r.decided_by ? String(r.decided_by) : null,
		createdAt: String(r.created_at),
		updatedAt: String(r.updated_at)
	};
}

export function getDailyCommittedCents(workspaceId: string): number {
	const dayPrefix = `${getTodayUtcPrefix()}%`;
	const row = getDb()
		.prepare(
			`SELECT COALESCE(SUM(amount_cents), 0) AS total
			 FROM audit_events
			 WHERE workspace_id = ?
			   AND created_at LIKE ?
			   AND status IN ('settled', 'pending_human', 'approved_human')`
		)
		.get(workspaceId, dayPrefix) as Record<string, unknown> | undefined;
	return Number(row?.total ?? 0);
}

export function simulateAndRecordPayment(input: {
	workspaceId: string;
	rail: string;
	merchant: string;
	domain: string;
	category: string;
	amountCents: number;
	currency: string;
	idempotencyKey: string;
}): { event: AuditEventRecord; replayed: boolean } {
	const db = getDb();
	const policy = getPolicy(input.workspaceId);
	const payloadHash = computePayloadHash({
		rail: input.rail,
		merchant: input.merchant,
		domain: input.domain,
		amountCents: input.amountCents,
		currency: input.currency
	});

	const existing = db
		.prepare(
			'SELECT * FROM audit_events WHERE workspace_id = ? AND idempotency_key = ? ORDER BY created_at DESC LIMIT 1'
		)
		.get(input.workspaceId, input.idempotencyKey.trim()) as Record<string, unknown> | undefined;

	const now = nowIso();
	if (existing) {
		if (String(existing.payload_hash) === payloadHash) {
			return { event: mapAuditRow(existing), replayed: true };
		}
		const id = `evt_${crypto.randomUUID()}`;
		const reason =
			'409 IDEMPOTENCY_MISMATCH: Idempotency key reused with mutated amount, merchant, domain, or rail.';
		db.prepare(
			`INSERT INTO audit_events (
				id, workspace_id, agent_id, rail, merchant, domain, category,
				amount_cents, currency, idempotency_key, payload_hash,
				decision, status, reason_code, reason, decided_by, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'denied', 'tamper_blocked', 'IDEMPOTENCY_MISMATCH', ?, 'policy-engine', ?, ?)`
		).run(
			id,
			input.workspaceId,
			policy.agentId,
			input.rail,
			input.merchant,
			input.domain,
			input.category,
			input.amountCents,
			input.currency.toUpperCase(),
			input.idempotencyKey.trim(),
			payloadHash,
			reason,
			now,
			now
		);
		const row = db.prepare('SELECT * FROM audit_events WHERE id = ?').get(id) as Record<
			string,
			unknown
		>;
		return { event: mapAuditRow(row), replayed: false };
	}

	const committed = getDailyCommittedCents(input.workspaceId);
	const verdict = evaluatePolicy(
		policy,
		{
			rail: input.rail,
			merchant: input.merchant,
			domain: input.domain,
			category: input.category,
			amountCents: input.amountCents,
			currency: input.currency
		},
		committed
	);

	const status: AuditEventRecord['status'] =
		verdict.decision === 'approved'
			? 'settled'
			: verdict.decision === 'pending_human'
				? 'pending_human'
				: 'blocked';

	const id = `evt_${crypto.randomUUID()}`;
	db.prepare(
		`INSERT INTO audit_events (
			id, workspace_id, agent_id, rail, merchant, domain, category,
			amount_cents, currency, idempotency_key, payload_hash,
			decision, status, reason_code, reason, decided_by, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	).run(
		id,
		input.workspaceId,
		policy.agentId,
		input.rail,
		input.merchant.trim(),
		input.domain.trim(),
		input.category.trim(),
		input.amountCents,
		input.currency.trim().toUpperCase(),
		input.idempotencyKey.trim() || `idem_${crypto.randomUUID().slice(0, 8)}`,
		payloadHash,
		verdict.decision,
		status,
		verdict.reasonCode,
		verdict.reason,
		verdict.decision === 'pending_human' ? null : 'policy-engine',
		now,
		now
	);

	const created = db.prepare('SELECT * FROM audit_events WHERE id = ?').get(id) as Record<
		string,
		unknown
	>;
	return { event: mapAuditRow(created), replayed: false };
}

export function decideApproval(
	workspaceId: string,
	eventId: string,
	approved: boolean,
	reviewerEmail: string
): void {
	const now = nowIso();
	const newStatus = approved ? 'approved_human' : 'denied';
	const newDecision = approved ? 'approved' : 'denied';
	const reason = approved
		? `Manually approved by ${reviewerEmail} and queued for connector settlement.`
		: `Explicitly denied by ${reviewerEmail}. Reserved budget released.`;

	getDb()
		.prepare(
			`UPDATE audit_events
			 SET status = ?, decision = ?, reason = ?, decided_by = ?, updated_at = ?
			 WHERE id = ? AND workspace_id = ? AND status = 'pending_human'`
		)
		.run(newStatus, newDecision, reason, reviewerEmail, now, eventId, workspaceId);
}

function mapWebhookRow(r: Record<string, unknown>): AlertWebhookRecord {
	return {
		id: String(r.id),
		workspaceId: String(r.workspace_id),
		label: String(r.label),
		url: String(r.url),
		events: JSON.parse(String(r.events_json)) as AlertEventType[],
		maskedSecret: r.masked_secret ? String(r.masked_secret) : null,
		enabled: Boolean(r.enabled),
		lastStatusCode: r.last_status_code != null ? Number(r.last_status_code) : null,
		lastTriggeredAt: r.last_triggered_at ? String(r.last_triggered_at) : null,
		lastError: r.last_error ? String(r.last_error) : null,
		createdAt: String(r.created_at)
	};
}

export function listAlertWebhooks(workspaceId: string): AlertWebhookRecord[] {
	const rows = getDb()
		.prepare('SELECT * FROM alert_webhooks WHERE workspace_id = ? ORDER BY created_at DESC')
		.all(workspaceId) as Record<string, unknown>[];
	return rows.map(mapWebhookRow);
}

export function createAlertWebhook(input: {
	workspaceId: string;
	label: string;
	url: string;
	events: AlertEventType[];
	rawSecret?: string;
}): AlertWebhookRecord {
	const id = `whk_${crypto.randomUUID()}`;
	const now = nowIso();
	const trimmedSecret = (input.rawSecret || '').trim();
	const encrypted = trimmedSecret ? encryptSecret(trimmedSecret) : null;
	const masked = trimmedSecret ? maskSecret(trimmedSecret) : null;

	getDb()
		.prepare(
			`INSERT INTO alert_webhooks (
				id, workspace_id, label, url, events_json, encrypted_secret, masked_secret, enabled, created_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
		)
		.run(
			id,
			input.workspaceId,
			input.label.trim() || 'Alert Webhook',
			input.url.trim(),
			JSON.stringify(input.events),
			encrypted,
			masked,
			now
		);

	return listAlertWebhooks(input.workspaceId).find((w) => w.id === id)!;
}

export function toggleAlertWebhook(workspaceId: string, webhookId: string): boolean | null {
	const db = getDb();
	db.prepare(
		'UPDATE alert_webhooks SET enabled = CASE WHEN enabled = 1 THEN 0 ELSE 1 END WHERE id = ? AND workspace_id = ?'
	).run(webhookId, workspaceId);
	const row = db
		.prepare('SELECT enabled FROM alert_webhooks WHERE id = ? AND workspace_id = ?')
		.get(webhookId, workspaceId) as { enabled?: number } | undefined;
	return row ? Boolean(row.enabled) : null;
}

export function deleteAlertWebhook(workspaceId: string, webhookId: string): void {
	getDb()
		.prepare('DELETE FROM alert_webhooks WHERE id = ? AND workspace_id = ?')
		.run(webhookId, workspaceId);
}

export function getActiveWebhooksForEvent(
	workspaceId: string,
	eventType: AlertEventType
): Array<{ record: AlertWebhookRecord; signingSecret: string | null }> {
	const rows = getDb()
		.prepare('SELECT * FROM alert_webhooks WHERE workspace_id = ? AND enabled = 1')
		.all(workspaceId) as Record<string, unknown>[];

	return rows
		.map((r) => ({
			record: mapWebhookRow(r),
			signingSecret: r.encrypted_secret ? decryptSecret(String(r.encrypted_secret)) : null
		}))
		.filter(({ record }) => record.events.includes(eventType));
}

export function getWebhookWithSecret(
	workspaceId: string,
	webhookId: string
): { record: AlertWebhookRecord; signingSecret: string | null } | null {
	const row = getDb()
		.prepare('SELECT * FROM alert_webhooks WHERE id = ? AND workspace_id = ?')
		.get(webhookId, workspaceId) as Record<string, unknown> | undefined;
	if (!row) return null;
	return {
		record: mapWebhookRow(row),
		signingSecret: row.encrypted_secret ? decryptSecret(String(row.encrypted_secret)) : null
	};
}

export function recordWebhookDelivery(
	webhookId: string,
	statusCode: number | null,
	errorMsg: string | null
): void {
	getDb()
		.prepare(
			'UPDATE alert_webhooks SET last_status_code = ?, last_triggered_at = ?, last_error = ? WHERE id = ?'
		)
		.run(statusCode, nowIso(), errorMsg, webhookId);
}
