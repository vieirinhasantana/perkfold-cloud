import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	computePayloadHash,
	evaluatePolicy,
	exportConnectorsYaml,
	exportPolicyYaml,
	parseDecimalToCents
} from '../src/lib/domain/policy-engine.ts';
import type { PaymentConnectorRecord, SpendPolicy } from '../src/lib/domain/types.ts';
import { decryptSecret, encryptSecret, hashPassword, verifyPassword } from '../src/lib/server/crypto.ts';
import {
	maskEmail,
	safeNextPath,
	validateEmail,
	validateLogin,
	validateName,
	validateOtpCode,
	validatePassword,
	validateRegister
} from '../src/lib/domain/validation.ts';

const basePolicy: SpendPolicy = {
	workspaceId: 'ws_test',
	version: '1.0',
	agentId: 'finance-agent-01',
	currency: 'USD',
	perTransactionAutoCents: 5000,
	requireHumanAboveCents: 5000,
	dailyHardCapCents: 30000,
	reservationTtlSeconds: 900,
	credentialTtlSeconds: 300,
	allowedDomains: ['api.openai.com', '*.amazon.com'],
	blockedCategories: ['gambling', 'wire_transfer'],
	killSwitch: false,
	updatedAt: '2026-12-09T00:00:00.000Z'
};

describe('Perkfold Cloud deterministic policy engine', () => {
	it('auto-approves within per-tx limit and daily hard cap', () => {
		const res = evaluatePolicy(
			basePolicy,
			{
				rail: 'stripe',
				merchant: 'OpenAI',
				domain: 'https://api.openai.com/v1/billing',
				category: 'llm_tokens',
				amountCents: 2500,
				currency: 'USD'
			},
			1000
		);
		assert.equal(res.decision, 'approved');
		assert.equal(res.reasonCode, 'WITHIN_AUTO_LIMIT');
		assert.equal(res.remainingDailyCents, 26500);
	});

	it('escalates to human approval when above per-tx threshold', () => {
		const res = evaluatePolicy(
			basePolicy,
			{
				rail: 'brex',
				merchant: 'AWS',
				domain: 'aws.amazon.com',
				category: 'cloud_infra',
				amountCents: 18000,
				currency: 'USD'
			},
			0
		);
		assert.equal(res.decision, 'pending_human');
		assert.equal(res.reasonCode, 'EXCEEDS_AUTO_APPROVAL_LIMIT');
	});

	it('denies untrusted domains and blocked categories', () => {
		const badDomain = evaluatePolicy(
			basePolicy,
			{
				rail: 'stripe',
				merchant: 'Evil',
				domain: 'attacker-payout.ru',
				category: 'llm_tokens',
				amountCents: 1000,
				currency: 'USD'
			},
			0
		);
		assert.equal(badDomain.decision, 'denied');
		assert.equal(badDomain.reasonCode, 'DOMAIN_NOT_ALLOWED');

		const badCat = evaluatePolicy(
			basePolicy,
			{
				rail: 'stripe',
				merchant: 'OpenAI',
				domain: 'api.openai.com',
				category: 'wire_transfer',
				amountCents: 1000,
				currency: 'USD'
			},
			0
		);
		assert.equal(badCat.decision, 'denied');
		assert.equal(badCat.reasonCode, 'CATEGORY_BLOCKED');
	});

	it('denies daily hard cap breaches and active kill switch', () => {
		const capRes = evaluatePolicy(
			basePolicy,
			{
				rail: 'stripe',
				merchant: 'OpenAI',
				domain: 'api.openai.com',
				category: 'llm_tokens',
				amountCents: 5000,
				currency: 'USD'
			},
			26000
		);
		assert.equal(capRes.decision, 'denied');
		assert.equal(capRes.reasonCode, 'DAILY_HARD_CAP_EXCEEDED');

		const killRes = evaluatePolicy(
			{ ...basePolicy, killSwitch: true },
			{
				rail: 'stripe',
				merchant: 'OpenAI',
				domain: 'api.openai.com',
				category: 'llm_tokens',
				amountCents: 100,
				currency: 'USD'
			},
			0
		);
		assert.equal(killRes.decision, 'denied');
		assert.equal(killRes.reasonCode, 'KILL_SWITCH_ACTIVE');
	});

	it('parses decimal currency safely into integer cents and hashes canonically', () => {
		assert.equal(parseDecimalToCents('49.95'), 4995);
		assert.throws(() => parseDecimalToCents('0'));

		const h1 = computePayloadHash({
			rail: 'stripe',
			merchant: 'OpenAI',
			domain: 'https://API.OPENAI.COM/v1',
			amountCents: 5000,
			currency: 'usd'
		});
		const h2 = computePayloadHash({
			rail: 'stripe',
			merchant: 'OpenAI',
			domain: 'api.openai.com',
			amountCents: 5000,
			currency: 'USD'
		});
		const h3 = computePayloadHash({
			rail: 'stripe',
			merchant: 'OpenAI',
			domain: 'api.openai.com',
			amountCents: 50000,
			currency: 'USD'
		});
		assert.equal(h1, h2);
		assert.notEqual(h1, h3);
	});

	it('exports policy.yaml and connectors.yaml without ever leaking raw secrets', () => {
		const policyYaml = exportPolicyYaml(basePolicy);
		assert.match(policyYaml, /per_transaction_auto: '50\.00'/);
		assert.match(policyYaml, /daily_hard_cap: '300\.00'/);

		const connectors: PaymentConnectorRecord[] = [
			{
				id: 'c1',
				workspaceId: 'ws_test',
				name: 'local-prod',
				type: 'pix',
				description: 'Local rail',
				endpointUrl: 'https://pix.example.com/v1/transfers',
				supportedCurrencies: ['USD'],
				authType: 'hmac_sha256',
				authHeader: null,
				secretEnvVar: 'PIX_SECRET_ENV_REF',
				maskedSecret: 'whse••••9999',
				enabled: true,
				metadata: {},
				createdAt: '2026-12-09T00:00:00.000Z'
			}
		];

		const yamlText = exportConnectorsYaml(connectors);
		assert.match(yamlText, /auth_secret_env: PIX_SECRET_ENV_REF/);
		assert.doesNotMatch(yamlText, /whse••••9999/);
	});
});

describe('Perkfold Cloud vault crypto & password hashing', () => {
	it('hashes and verifies passwords with scrypt timing-safe check', () => {
		const stored = hashPassword('super-strong-password');
		assert.equal(verifyPassword('super-strong-password', stored), true);
		assert.equal(verifyPassword('wrong-password', stored), false);
	});

	it('encrypts and decrypts BYO secrets with AES-256-GCM and rejects tampering', () => {
		const secret = 'sk_live_51SecretKeyValue9988';
		const ciphertext = encryptSecret(secret);
		assert.ok(!ciphertext.includes(secret));
		assert.equal(decryptSecret(ciphertext), secret);

		const parts = ciphertext.split(':');
		parts[3] = parts[3].slice(0, -2) + 'aa';
		assert.throws(() => decryptSecret(parts.join(':')));
	});
});

describe('Perkfold Cloud field validation', () => {
	it('validates email, name, password and OTP formats', () => {
		assert.equal(validateEmail('jane@example.com'), null);
		assert.ok(validateEmail('not-an-email'));
		assert.ok(validateEmail(''));
		assert.equal(validateName('Jane Doe'), null);
		assert.ok(validateName('J'));
		assert.equal(validatePassword('secret123'), null);
		assert.ok(validatePassword('short1'));
		assert.ok(validatePassword('allletters'));
		assert.ok(validatePassword('12345678'));
		assert.equal(validateOtpCode('123456'), null);
		assert.ok(validateOtpCode('12345'));
		assert.ok(validateOtpCode('abcdef'));
	});

	it('returns per-field errors for login and register', () => {
		const loginErrors = validateLogin({ email: 'bad', password: '' });
		assert.ok(loginErrors.email);
		assert.ok(loginErrors.password);

		const registerErrors = validateRegister({
			name: '',
			email: 'bad',
			password: 'weak',
			confirmPassword: 'different'
		});
		assert.ok(registerErrors.name);
		assert.ok(registerErrors.email);
		assert.ok(registerErrors.password);
		assert.ok(registerErrors.confirmPassword);

		const ok = validateRegister({
			name: 'Jane Doe',
			email: 'jane@example.com',
			password: 'secret123',
			confirmPassword: 'secret123'
		});
		assert.deepEqual(ok, {});
	});

	it('sanitizes redirects and masks emails', () => {
		assert.equal(safeNextPath('/app/policies'), '/app/policies');
		assert.equal(safeNextPath('https://evil.example'), '/app');
		assert.equal(safeNextPath('//evil.example'), '/app');
		assert.equal(safeNextPath(null), '/app');
		assert.equal(maskEmail('jane@example.com'), 'j***@example.com');
	});
});
