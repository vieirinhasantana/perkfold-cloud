import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { exportPolicyYaml, parseDecimalToCents } from '#lib/domain/policy-engine.ts';
import { getPolicy, updatePolicy } from '#lib/server/db.ts';
import { dispatchWorkspaceAlerts } from '#lib/server/webhooks.ts';

const ALLOWED_CURRENCIES = new Set(['USD', 'EUR', 'GBP', 'USDC']);

export const load: PageServerLoad = async ({ locals }) => {
	const policy = getPolicy(locals.workspace!.id);
	return {
		policy,
		policyYaml: exportPolicyYaml(policy)
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const form = await request.formData();
		const previous = getPolicy(locals.workspace!.id);

		try {
			const currency = String(form.get('currency') || 'USD').trim().toUpperCase();
			if (!ALLOWED_CURRENCIES.has(currency)) {
				return fail(400, {
					notice: { kind: 'error' as const, message: 'Unsupported base currency.' }
				});
			}

			const perTransactionAutoCents = parseDecimalToCents(
				String(form.get('perTransactionAuto') || '50.00')
			);
			const requireHumanAboveCents = parseDecimalToCents(
				String(form.get('requireHumanAbove') || '50.00')
			);
			const dailyHardCapCents = parseDecimalToCents(
				String(form.get('dailyHardCap') || '300.00')
			);

			if (perTransactionAutoCents > dailyHardCapCents) {
				return fail(400, {
					notice: {
						kind: 'error' as const,
						message: 'Auto-approve limit cannot exceed the daily hard cap.'
					}
				});
			}

			const reservationTtlSeconds = Math.min(
				86400,
				Math.max(30, Number(form.get('reservationTtlSeconds') || 900) || 900)
			);
			const credentialTtlSeconds = Math.min(
				3600,
				Math.max(30, Number(form.get('credentialTtlSeconds') || 300) || 300)
			);

			const allowedDomains = String(form.get('allowedDomains') || '')
				.split(/[,\n]/)
				.map((s) => s.trim().toLowerCase())
				.filter(Boolean)
				.slice(0, 100);

			const blockedCategories = String(form.get('blockedCategories') || '')
				.split(/[,\n]/)
				.map((s) => s.trim().toLowerCase())
				.filter(Boolean)
				.slice(0, 100);

			const killSwitch = form.get('killSwitch') === 'on';

			updatePolicy(locals.workspace!.id, {
				agentId: String(form.get('agentId') || previous.agentId).trim().slice(0, 64),
				currency,
				perTransactionAutoCents,
				requireHumanAboveCents,
				dailyHardCapCents,
				reservationTtlSeconds,
				credentialTtlSeconds,
				allowedDomains,
				blockedCategories,
				killSwitch
			});

			if (previous.killSwitch !== killSwitch) {
				await dispatchWorkspaceAlerts(locals.workspace!.id, 'kill_switch.changed', {
					kill_switch: killSwitch,
					actor: locals.user!.email
				});
			}

			return {
				notice: {
					kind: 'success' as const,
					message: 'Spend policy saved. New rules apply immediately to all agent requests.'
				}
			};
		} catch (err) {
			return fail(400, {
				notice: {
					kind: 'error' as const,
					message: err instanceof Error ? err.message : 'Could not update policy.'
				}
			});
		}
	}
};
