import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { parseDecimalToCents } from '$lib/domain/policy-engine.ts';
import {
	createMcpKey,
	decideApproval,
	getDailyCommittedCents,
	getPolicy,
	listAuditEvents,
	listConnectors,
	listMcpKeys,
	revokeMcpKey,
	setKillSwitch,
	simulateAndRecordPayment
} from '$lib/server/db.ts';
import { getServerEnv } from '$lib/server/env.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const wsId = locals.workspace!.id;
	const policy = getPolicy(wsId);
	const connectors = listConnectors(wsId);
	const keys = listMcpKeys(wsId);
	const events = listAuditEvents(wsId, 20);
	const dailyCommittedCents = getDailyCommittedCents(wsId);
	const blockedCount = events.filter(
		(e) => e.status === 'blocked' || e.status === 'tamper_blocked' || e.status === 'denied'
	).length;
	const pending = events.filter((e) => e.status === 'pending_human');
	const pendingCount = pending.length;
	const origin = getServerEnv().appOrigin || url.origin;

	return {
		policy,
		connectors,
		keys,
		events,
		dailyCommittedCents,
		blockedCount,
		pendingCount,
		pending,
		mcpEndpoint: `${origin}/mcp/${locals.workspace!.slug}`
	};
};

export const actions: Actions = {
	decide: async ({ locals, request }) => {
		const form = await request.formData();
		const eventId = String(form.get('eventId') || '');
		if (eventId) {
			decideApproval(
				locals.workspace!.id,
				eventId,
				form.get('decision') === 'approve',
				locals.user!.email
			);
		}
		return { decided: true };
	},

	toggleKillSwitch: async ({ locals, request }) => {
		const form = await request.formData();
		const enabled = form.get('enabled') === 'true';
		setKillSwitch(locals.workspace!.id, enabled);
		return { killSwitchUpdated: true };
	},

	createKey: async ({ locals, request }) => {
		const form = await request.formData();
		const label = String(form.get('label') || '').trim();
		const created = createMcpKey(locals.workspace!.id, label || 'MCP Client Key');
		return { createdKey: created.plaintextKey, keyLabel: created.record.label };
	},

	revokeKey: async ({ locals, request }) => {
		const form = await request.formData();
		const keyId = String(form.get('keyId') || '');
		if (keyId) {
			revokeMcpKey(locals.workspace!.id, keyId);
		}
		return { revokedKey: true };
	},

	simulatePayment: async ({ locals, request }) => {
		const form = await request.formData();
		const rail = String(form.get('rail') || 'stripe-sandbox').trim();
		const merchant = String(form.get('merchant') || 'OpenAI API').trim();
		const domain = String(form.get('domain') || 'api.openai.com').trim();
		const category = String(form.get('category') || 'llm_tokens').trim();
		const currency = String(form.get('currency') || 'USD').trim().toUpperCase();
		const idempotencyKey =
			String(form.get('idempotencyKey') || '').trim() || `sim-${Date.now()}`;
		const rawAmount = String(form.get('amount') || '').trim();

		let amountCents: number;
		try {
			amountCents = parseDecimalToCents(rawAmount);
		} catch (err) {
			return fail(400, { simError: err instanceof Error ? err.message : 'Invalid amount.' });
		}

		const result = simulateAndRecordPayment({
			workspaceId: locals.workspace!.id,
			rail,
			merchant,
			domain,
			category,
			amountCents,
			currency,
			idempotencyKey
		});

		return { simResult: result.event, replayed: result.replayed };
	}
};
