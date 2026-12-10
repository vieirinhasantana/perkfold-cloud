import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { parseDecimalToCents } from '#lib/domain/policy-engine.ts';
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
} from '#lib/server/db.ts';
import { getServerEnv } from '#lib/server/env.ts';
import { dispatchWorkspaceAlerts } from '#lib/server/webhooks.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const wsId = locals.workspace!.id;
	const policy = getPolicy(wsId);
	const connectors = listConnectors(wsId);
	const keys = listMcpKeys(wsId);
	const events = listAuditEvents(wsId, 20);
	const dailyCommittedCents = getDailyCommittedCents(wsId);
	const pending = events.filter((e) => e.status === 'pending_human');
	const origin = getServerEnv().appOrigin || url.origin;

	return {
		policy,
		connectors,
		keys,
		events,
		dailyCommittedCents,
		pending,
		mcpEndpoint: `${origin}/mcp/${locals.workspace!.slug}`
	};
};

export const actions: Actions = {
	decide: async ({ locals, request }) => {
		const form = await request.formData();
		const eventId = String(form.get('eventId') || '');
		const approved = form.get('decision') === 'approve';
		if (!eventId) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing approval ID.' } });
		}
		decideApproval(locals.workspace!.id, eventId, approved, locals.user!.email);
		return {
			notice: {
				kind: approved ? ('success' as const) : ('warning' as const),
				message: approved
					? 'Payment approved and marked for execution.'
					: 'Payment denied. Reserved budget has been released.'
			}
		};
	},

	toggleKillSwitch: async ({ locals, request }) => {
		const form = await request.formData();
		const enabled = form.get('enabled') === 'true';
		setKillSwitch(locals.workspace!.id, enabled);
		await dispatchWorkspaceAlerts(locals.workspace!.id, 'kill_switch.changed', {
			kill_switch: enabled,
			actor: locals.user!.email
		});
		return {
			notice: {
				kind: enabled ? ('warning' as const) : ('success' as const),
				message: enabled
					? 'Kill switch activated. All autonomous agent payments are now blocked.'
					: 'Agents resumed. Payments will follow your spend policy.'
			}
		};
	},

	createKey: async ({ locals, request }) => {
		const form = await request.formData();
		const label = String(form.get('label') || '').trim().slice(0, 60) || 'MCP Client Key';
		const created = createMcpKey(locals.workspace!.id, label);
		return {
			createdKey: created.plaintextKey,
			notice: {
				kind: 'success' as const,
				message: `Created MCP key "${created.record.label}". Copy it now — it will not be shown again.`
			}
		};
	},

	revokeKey: async ({ locals, request }) => {
		const form = await request.formData();
		const keyId = String(form.get('keyId') || '');
		if (!keyId) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing key ID.' } });
		}
		revokeMcpKey(locals.workspace!.id, keyId);
		return {
			notice: {
				kind: 'warning' as const,
				message: 'MCP key revoked. Any agent using it will be rejected immediately.'
			}
		};
	},

	simulatePayment: async ({ locals, request }) => {
		const form = await request.formData();
		const rail = String(form.get('rail') || 'stripe-sandbox').trim().slice(0, 60);
		const merchant = String(form.get('merchant') || 'Test Merchant').trim().slice(0, 80);
		const domain = String(form.get('domain') || 'api.openai.com').trim().slice(0, 120);
		const category = String(form.get('category') || '').trim().slice(0, 50);
		const currency = String(form.get('currency') || 'USD').trim().toUpperCase().slice(0, 6);
		const idempotencyKey =
			String(form.get('idempotencyKey') || '').trim().slice(0, 80) || `sim-${Date.now()}`;
		const rawAmount = String(form.get('amount') || '').trim();

		let amountCents: number;
		try {
			amountCents = parseDecimalToCents(rawAmount);
		} catch (err) {
			return fail(400, {
				notice: {
					kind: 'error' as const,
					message: err instanceof Error ? err.message : 'Invalid payment amount.'
				}
			});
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

		if (!result.replayed) {
			if (result.event.status === 'tamper_blocked') {
				await dispatchWorkspaceAlerts(locals.workspace!.id, 'payment.tamper_blocked', {
					event_id: result.event.id,
					rail,
					domain,
					amount_cents: amountCents,
					reason: result.event.reason
				});
			} else if (result.event.status === 'blocked') {
				await dispatchWorkspaceAlerts(locals.workspace!.id, 'payment.blocked', {
					event_id: result.event.id,
					rail,
					domain,
					amount_cents: amountCents,
					reason_code: result.event.reasonCode,
					reason: result.event.reason
				});
			} else if (result.event.status === 'pending_human') {
				await dispatchWorkspaceAlerts(locals.workspace!.id, 'payment.pending_approval', {
					event_id: result.event.id,
					rail,
					domain,
					amount_cents: amountCents,
					reason: result.event.reason
				});
			}
		}

		const kind =
			result.event.decision === 'approved'
				? ('success' as const)
				: result.event.decision === 'pending_human'
					? ('warning' as const)
					: ('error' as const);

		return {
			notice: {
				kind,
				message: `${result.event.status.replace('_', ' ').toUpperCase()}${result.replayed ? ' (idempotent replay)' : ''} — ${result.event.reason}`
			}
		};
	}
};
