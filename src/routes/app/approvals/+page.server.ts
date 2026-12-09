import type { Actions, PageServerLoad } from './$types';
import { decideApproval, listAuditEvents } from '$lib/server/db.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const events = listAuditEvents(locals.workspace!.id, 100);
	const pending = events.filter((e) => e.status === 'pending_human');
	return { events, pending };
};

export const actions: Actions = {
	decide: async ({ locals, request }) => {
		const form = await request.formData();
		const eventId = String(form.get('eventId') || '');
		const decision = form.get('decision') === 'approve';
		if (eventId) {
			decideApproval(locals.workspace!.id, eventId, decision, locals.user!.email);
		}
		return { decided: true };
	}
};
