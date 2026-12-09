import crypto from 'node:crypto';
import yaml from 'js-yaml';
import { formatMoneyFromCents } from './money.ts';
import type {
	PaymentConnectorRecord,
	PolicyEvaluationRequest,
	PolicyEvaluationResult,
	SpendPolicy
} from './types.ts';

function normalizeDomain(domain: string): string {
	const cleaned = domain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0] ?? '';
	return cleaned.split(':')[0] ?? '';
}

function matchesAllowedDomain(targetDomain: string, allowedPattern: string): boolean {
	const target = normalizeDomain(targetDomain);
	const pattern = normalizeDomain(allowedPattern);
	if (!target || !pattern) return false;
	if (pattern.startsWith('*.')) {
		const suffix = pattern.slice(1);
		return target.endsWith(suffix) && target.length > suffix.length;
	}
	return target === pattern || target.endsWith(`.${pattern}`);
}

export { formatMoneyFromCents };

export function parseDecimalToCents(raw: string | number): number {
	const str = String(raw).trim().replace(',', '.');
	if (!/^\d+(\.\d{1,2})?$/.test(str)) {
		throw new Error(`Invalid monetary value: "${raw}". Use up to 2 decimal places.`);
	}
	const [whole, frac = ''] = str.split('.');
	const paddedFrac = (frac + '00').slice(0, 2);
	const cents = Number(whole) * 100 + Number(paddedFrac);
	if (!Number.isSafeInteger(cents) || cents <= 0) {
		throw new Error('Monetary amount must be greater than zero.');
	}
	return cents;
}

export function computePayloadHash(input: {
	rail: string;
	merchant: string;
	domain: string;
	amountCents: number;
	currency: string;
}): string {
	const canonical = JSON.stringify({
		amount_cents: input.amountCents,
		currency: input.currency.trim().toUpperCase(),
		domain: normalizeDomain(input.domain),
		merchant: input.merchant.trim(),
		rail: input.rail.trim().toLowerCase()
	});
	return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/**
 * Deterministic policy evaluation executed strictly outside any LLM.
 */
export function evaluatePolicy(
	policy: SpendPolicy,
	request: PolicyEvaluationRequest,
	dailyCommittedCents: number
): PolicyEvaluationResult {
	const remaining = Math.max(0, policy.dailyHardCapCents - dailyCommittedCents);
	const reqCurrency = request.currency.trim().toUpperCase();
	const policyCurrency = policy.currency.trim().toUpperCase();

	if (policy.killSwitch) {
		return {
			decision: 'denied',
			reasonCode: 'KILL_SWITCH_ACTIVE',
			reason: 'Workspace kill switch is active. All agent spend is halted.',
			dailyCommittedCents,
			remainingDailyCents: remaining
		};
	}

	if (request.amountCents <= 0) {
		return {
			decision: 'denied',
			reasonCode: 'INVALID_AMOUNT',
			reason: 'Transaction amount must be strictly positive.',
			dailyCommittedCents,
			remainingDailyCents: remaining
		};
	}

	if (reqCurrency !== policyCurrency && !(policyCurrency === 'USD' && reqCurrency === 'USDC')) {
		return {
			decision: 'denied',
			reasonCode: 'CURRENCY_MISMATCH',
			reason: `Currency ${reqCurrency} is not permitted under ${policyCurrency} policy.`,
			dailyCommittedCents,
			remainingDailyCents: remaining
		};
	}

	const normalizedDomain = normalizeDomain(request.domain);
	if (
		policy.allowedDomains.length > 0 &&
		!policy.allowedDomains.some((allowed) => matchesAllowedDomain(normalizedDomain, allowed))
	) {
		return {
			decision: 'denied',
			reasonCode: 'DOMAIN_NOT_ALLOWED',
			reason: `Domain "${normalizedDomain || request.domain}" is outside the explicit allowlist.`,
			dailyCommittedCents,
			remainingDailyCents: remaining
		};
	}

	const normalizedCategory = request.category.trim().toLowerCase();
	const blockedSet = new Set(policy.blockedCategories.map((c) => c.trim().toLowerCase()));
	if (normalizedCategory && blockedSet.has(normalizedCategory)) {
		return {
			decision: 'denied',
			reasonCode: 'CATEGORY_BLOCKED',
			reason: `Category "${normalizedCategory}" is explicitly blocked by spend policy.`,
			dailyCommittedCents,
			remainingDailyCents: remaining
		};
	}

	if (dailyCommittedCents + request.amountCents > policy.dailyHardCapCents) {
		return {
			decision: 'denied',
			reasonCode: 'DAILY_HARD_CAP_EXCEEDED',
			reason: `Would exceed daily hard cap (${formatMoneyFromCents(policy.dailyHardCapCents, policyCurrency)}; remaining ${formatMoneyFromCents(remaining, policyCurrency)}).`,
			dailyCommittedCents,
			remainingDailyCents: remaining
		};
	}

	const autoCeiling = Math.min(policy.perTransactionAutoCents, policy.requireHumanAboveCents);
	if (request.amountCents > autoCeiling) {
		return {
			decision: 'pending_human',
			reasonCode: 'EXCEEDS_AUTO_APPROVAL_LIMIT',
			reason: `Amount (${formatMoneyFromCents(request.amountCents, reqCurrency)}) exceeds automatic limit (${formatMoneyFromCents(autoCeiling, policyCurrency)}). Human approval queued.`,
			dailyCommittedCents,
			remainingDailyCents: remaining
		};
	}

	return {
		decision: 'approved',
		reasonCode: 'WITHIN_AUTO_LIMIT',
		reason: `Authorized deterministically within per-tx (${formatMoneyFromCents(autoCeiling, policyCurrency)}) and daily cap.`,
		dailyCommittedCents,
		remainingDailyCents: Math.max(0, remaining - request.amountCents)
	};
}

/**
 * Generates perkfold-oss compatible policy.yaml from workspace SpendPolicy.
 */
export function exportPolicyYaml(policy: SpendPolicy): string {
	const doc = {
		version: policy.version,
		agent_id: policy.agentId,
		currency: policy.currency,
		reservation_ttl_seconds: policy.reservationTtlSeconds,
		credential_ttl_seconds: policy.credentialTtlSeconds,
		kill_switch: policy.killSwitch,
		limits: {
			per_transaction_auto: (policy.perTransactionAutoCents / 100).toFixed(2),
			require_human_above: (policy.requireHumanAboveCents / 100).toFixed(2),
			daily_hard_cap: (policy.dailyHardCapCents / 100).toFixed(2)
		},
		rules: {
			allowed_domains: policy.allowedDomains,
			blocked_categories: policy.blockedCategories
		}
	};
	return yaml.dump(doc, { lineWidth: 100, noRefs: true });
}

/**
 * Generates perkfold-oss compatible connectors.yaml WITHOUT ever emitting raw secrets.
 * Every credential stays referenced strictly via ${ENV_VAR} placeholders.
 */
export function exportConnectorsYaml(connectors: PaymentConnectorRecord[]): string {
	const entries = connectors
		.filter((c) => c.enabled)
		.map((c) => {
			if (c.type === 'stripe') {
				return {
					name: c.name,
					type: 'stripe',
					secret_key_env: c.secretEnvVar || 'PERKFOLD_STRIPE_SECRET_KEY',
					...(c.endpointUrl ? { api_base_url: c.endpointUrl } : {}),
					...(c.metadata.cardholderIdEnv
						? { cardholder_id_env: c.metadata.cardholderIdEnv }
						: {})
				};
			}
			if (c.type === 'evm_crypto') {
				return {
					name: c.name,
					type: 'evm_crypto',
					rpc_url_env: c.metadata.rpcUrlEnv || 'PERKFOLD_EVM_RPC_URL',
					private_key_env: c.secretEnvVar || 'PERKFOLD_EVM_PRIVATE_KEY',
					network: c.metadata.network || 'base-sepolia',
					asset: c.metadata.asset || 'USDC'
				};
			}
			return {
				name: c.name,
				type: 'webhook',
				description: c.description,
				url: c.endpointUrl || 'https://bridge.example.com/v1/payments',
				method: 'POST',
				supported_currencies: c.supportedCurrencies,
				auth_type: c.authType === 'hmac_sha256' || c.authType === 'header' ? c.authType : 'bearer',
				...(c.authHeader ? { auth_header: c.authHeader } : {}),
				auth_secret_env: c.secretEnvVar || `${c.name.toUpperCase()}_SECRET`
			};
		});

	return yaml.dump({ connectors: entries }, { lineWidth: 100, noRefs: true });
}
