import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { listAuditEvents } from '$lib/server/db.ts';

function csvCell(value: string | number | null): string {
	const raw = value === null ? '' : String(value);
	return `"${raw.replace(/"/g, '""')}"`;
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.workspace) {
		throw error(401, 'Unauthorized');
	}
	const events = listAuditEvents(locals.workspace.id, 500);
	const header = [
		'id',
		'created_at',
		'agent_id',
		'rail',
		'merchant',
		'domain',
		'amount_cents',
		'currency',
		'idempotency_key',
		'payload_hash',
		'status',
		'reason_code',
		'reason'
	].join(',');

	const rows = events.map((e) =>
		[
			e.id,
			e.createdAt,
			e.agentId,
			e.rail,
			e.merchant,
			e.domain,
			e.amountCents,
			e.currency,
			e.idempotencyKey,
			e.payloadHash,
			e.status,
			e.reasonCode,
			e.reason
		]
			.map(csvCell)
			.join(',')
	);

	return new Response([header, ...rows].join('\n'), {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': 'attachment; filename="perkfold-audit.csv"'
		}
	});
};
