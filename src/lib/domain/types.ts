export type ConnectorType =
	| 'stripe'
	| 'pix'
	| 'evm_crypto'
	| 'paypal'
	| 'brex'
	| 'ramp'
	| 'webhook';

export type AuthType =
	| 'bearer'
	| 'header'
	| 'hmac_sha256'
	| 'oauth2'
	| 'api_key'
	| 'private_key';

export type PolicyDecision = 'approved' | 'pending_human' | 'denied';

export type OAuthProvider = 'google' | 'github';

export interface User {
	id: string;
	email: string;
	name: string;
	avatarUrl: string | null;
	createdAt: string;
}

export interface Workspace {
	id: string;
	ownerUserId: string;
	name: string;
	slug: string;
	createdAt: string;
}

export interface SpendPolicy {
	workspaceId: string;
	version: string;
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
	updatedAt: string;
}

export interface PaymentConnectorRecord {
	id: string;
	workspaceId: string;
	name: string;
	type: ConnectorType;
	description: string;
	endpointUrl: string | null;
	supportedCurrencies: string[];
	authType: AuthType;
	authHeader: string | null;
	secretEnvVar: string;
	maskedSecret: string;
	enabled: boolean;
	metadata: Record<string, string>;
	createdAt: string;
}

export interface McpApiKeyRecord {
	id: string;
	workspaceId: string;
	label: string;
	prefix: string;
	scopes: string[];
	revokedAt: string | null;
	lastUsedAt: string | null;
	createdAt: string;
}

export interface AuditEventRecord {
	id: string;
	workspaceId: string;
	agentId: string;
	rail: string;
	merchant: string;
	domain: string;
	category: string;
	amountCents: number;
	currency: string;
	idempotencyKey: string;
	payloadHash: string;
	decision: PolicyDecision;
	status: 'settled' | 'pending_human' | 'approved_human' | 'denied' | 'blocked' | 'tamper_blocked';
	reasonCode: string;
	reason: string;
	decidedBy: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface PolicyEvaluationRequest {
	rail: string;
	merchant: string;
	domain: string;
	category: string;
	amountCents: number;
	currency: string;
}

export interface PolicyEvaluationResult {
	decision: PolicyDecision;
	reasonCode: string;
	reason: string;
	dailyCommittedCents: number;
	remainingDailyCents: number;
}

export interface OAuthProviderStatus {
	google: boolean;
	github: boolean;
}

export type AlertEventType =
	| 'payment.blocked'
	| 'payment.pending_approval'
	| 'payment.tamper_blocked'
	| 'kill_switch.changed';

export interface AlertWebhookRecord {
	id: string;
	workspaceId: string;
	label: string;
	url: string;
	events: AlertEventType[];
	maskedSecret: string | null;
	enabled: boolean;
	lastStatusCode: number | null;
	lastTriggeredAt: string | null;
	lastError: string | null;
	createdAt: string;
}
