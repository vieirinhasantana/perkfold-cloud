import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { AlertEventType } from '#lib/domain/types.ts';
import { ALLOWED_ALERT_EVENTS, validateWebhookUrl } from '#lib/domain/validation.ts';
import {
	createAlertWebhook,
	deleteAlertWebhook,
	listAlertWebhooks,
	toggleAlertWebhook
} from '#lib/server/db.ts';
import { sendTestWebhook } from '#lib/server/webhooks.ts';

export const load: PageServerLoad = async ({ locals }) => {
	return {
		webhooks: listAlertWebhooks(locals.workspace!.id)
	};
};

export const actions: Actions = {
	addWebhook: async ({ locals, request }) => {
		const form = await request.formData();
		const label = String(form.get('label') || '').trim().slice(0, 80);
		const url = String(form.get('url') || '').trim();
		const rawSecret = String(form.get('rawSecret') || '').trim().slice(0, 256);
		const selectedEvents = form
			.getAll('events')
			.map((v) => String(v))
			.filter((v): v is AlertEventType => ALLOWED_ALERT_EVENTS.has(v));

		const urlErr = validateWebhookUrl(url, { allowHttpInDev: true });
		if (urlErr) {
			return fail(400, { notice: { kind: 'error' as const, message: urlErr } });
		}
		if (selectedEvents.length === 0) {
			return fail(400, {
				notice: { kind: 'error' as const, message: 'Select at least one alert event.' }
			});
		}

		const created = createAlertWebhook({
			workspaceId: locals.workspace!.id,
			label: label || 'Alert Webhook',
			url,
			events: selectedEvents,
			rawSecret
		});

		return {
			notice: {
				kind: 'success' as const,
				message: `Alert webhook "${created.label}" saved. Click "Send test" to verify delivery.`
			}
		};
	},

	testWebhook: async ({ locals, request }) => {
		const form = await request.formData();
		const webhookId = String(form.get('webhookId') || '');
		if (!webhookId) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing webhook ID.' } });
		}
		const result = await sendTestWebhook(locals.workspace!.id, webhookId);
		if (result.ok) {
			return {
				notice: {
					kind: 'success' as const,
					message: `Test alert delivered successfully (HTTP ${result.statusCode}).`
				}
			};
		}
		return fail(502, {
			notice: {
				kind: 'error' as const,
				message: `Test delivery failed: ${result.error || 'Unknown error'}`
			}
		});
	},

	toggleWebhook: async ({ locals, request }) => {
		const form = await request.formData();
		const webhookId = String(form.get('webhookId') || '');
		const label = String(form.get('label') || 'Webhook');
		if (!webhookId) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing webhook ID.' } });
		}
		const enabled = toggleAlertWebhook(locals.workspace!.id, webhookId);
		return {
			notice: {
				kind: 'info' as const,
				message: enabled ? `Enabled webhook "${label}".` : `Paused webhook "${label}".`
			}
		};
	},

	deleteWebhook: async ({ locals, request }) => {
		const form = await request.formData();
		const webhookId = String(form.get('webhookId') || '');
		const label = String(form.get('label') || 'Webhook');
		if (!webhookId) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing webhook ID.' } });
		}
		deleteAlertWebhook(locals.workspace!.id, webhookId);
		return {
			notice: {
				kind: 'warning' as const,
				message: `Removed alert webhook "${label}".`
			}
		};
	}
};
