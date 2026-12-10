import type { AlertEventType } from '../domain/types.ts';
import { validateWebhookUrl } from '../domain/validation.ts';
import { hmacSha256Hex } from './crypto.ts';
import {
	getActiveWebhooksForEvent,
	getWebhookWithSecret,
	recordWebhookDelivery
} from './db.ts';

export interface WebhookDeliveryResult {
	ok: boolean;
	statusCode: number | null;
	error: string | null;
}

async function deliverSingle(
	webhookId: string,
	url: string,
	signingSecret: string | null,
	eventName: string,
	data: Record<string, unknown>
): Promise<WebhookDeliveryResult> {
	const urlError = validateWebhookUrl(url, { allowHttpInDev: true });
	if (urlError) {
		recordWebhookDelivery(webhookId, null, urlError);
		return { ok: false, statusCode: null, error: urlError };
	}

	const timestamp = new Date().toISOString();
	const body = JSON.stringify({
		event: eventName,
		timestamp,
		data
	});

	const headers: Record<string, string> = {
		'Content-Type': 'application/json',
		'User-Agent': 'Perkfold-Cloud-Webhook/1.0',
		'X-Perkfold-Event': eventName,
		'X-Perkfold-Timestamp': timestamp
	};

	if (signingSecret) {
		headers['X-Perkfold-Signature'] = `sha256=${hmacSha256Hex(signingSecret, `${timestamp}.${body}`)}`;
	}

	try {
		const res = await fetch(url, {
			method: 'POST',
			headers,
			body,
			signal: AbortSignal.timeout(5000)
		});
		const ok = res.ok;
		const error = ok ? null : `HTTP ${res.status} ${res.statusText}`.trim();
		recordWebhookDelivery(webhookId, res.status, error);
		return { ok, statusCode: res.status, error };
	} catch (err) {
		const msg = err instanceof Error ? err.message : 'Network delivery error';
		recordWebhookDelivery(webhookId, null, msg);
		return { ok: false, statusCode: null, error: msg };
	}
}

/**
 * Dispatches signed webhook alerts to all enabled workspace hooks subscribed to eventType.
 * Never throws so payment/policy actions remain resilient.
 */
export async function dispatchWorkspaceAlerts(
	workspaceId: string,
	eventType: AlertEventType,
	data: Record<string, unknown>
): Promise<void> {
	const targets = getActiveWebhooksForEvent(workspaceId, eventType);
	if (targets.length === 0) return;

	await Promise.allSettled(
		targets.map(({ record, signingSecret }) =>
			deliverSingle(record.id, record.url, signingSecret, eventType, data)
		)
	);
}

/**
 * Sends a live test ping to a specific workspace webhook and returns delivery status.
 */
export async function sendTestWebhook(
	workspaceId: string,
	webhookId: string
): Promise<WebhookDeliveryResult> {
	const target = getWebhookWithSecret(workspaceId, webhookId);
	if (!target) {
		return { ok: false, statusCode: null, error: 'Webhook not found.' };
	}
	return deliverSingle(
		target.record.id,
		target.record.url,
		target.signingSecret,
		'perkfold.test',
		{
			workspace_id: workspaceId,
			webhook_label: target.record.label,
			message: 'Test alert from Perkfold Cloud.'
		}
	);
}
