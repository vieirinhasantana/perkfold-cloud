import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { exportPolicyYaml, parseDecimalToCents } from '$lib/domain/policy-engine.ts';
import { getPolicy, updatePolicy } from '$lib/server/db.ts';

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
		try {
			const perTransactionAutoCents = parseDecimalToCents(
				String(form.get('perTransactionAuto') || '50.00')
			);
			const requireHumanAboveCents = parseDecimalToCents(
				String(form.get('requireHumanAbove') || '50.00')
			);
			const dailyHardCapCents = parseDecimalToCents(
				String(form.get('dailyHardCap') || '300.00')
			);
			const reservationTtlSeconds = Math.max(
				30,
				Number(form.get('reservationTtlSeconds') || 900)
			);
			const credentialTtlSeconds = Math.min(
				3600,
				Math.max(30, Number(form.get('credentialTtlSeconds') || 300))
			);

			const allowedDomains = String(form.get('allowedDomains') || '')
				.split(/[,\n]/)
				.map((s) => s.trim())
				.filter(Boolean);

			const blockedCategories = String(form.get('blockedCategories') || '')
				.split(/[,\n]/)
				.map((s) => s.trim().toLowerCase())
				.filter(Boolean);

			updatePolicy(locals.workspace!.id, {
				agentId: String(form.get('agentId') || 'finance-agent-01'),
				currency: String(form.get('currency') || 'USD'),
				perTransactionAutoCents,
				requireHumanAboveCents,
				dailyHardCapCents,
				reservationTtlSeconds,
				credentialTtlSeconds,
				allowedDomains,
				blockedCategories,
				killSwitch: form.get('killSwitch') === 'on'
			});

			return { saved: true };
		} catch (err) {
			return fail(400, {
				error: err instanceof Error ? err.message : 'Could not update policy.'
			});
		}
	}
};
