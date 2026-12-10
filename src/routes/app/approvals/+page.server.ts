import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { decideApproval, listAuditEvents } from '#lib/server/db.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const events = listAuditEvents(locals.workspace!.id, 100);
	const pending = events.filter((e) => e.status === 'pending_human');
	return { events, pending };
};

export const actions: Actions = {
	decide: async ({ locals, request }) => {
		const form = await request.formData();
		const eventId = String(form.get('eventId') || '');
		const merchant = String(form.get('merchant') || 'payment');
		const approved = form.get('decision') === 'approve';
		if (!eventId) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing approval ID.' } });
		}
		decideApproval(locals.workspace!.id, eventId, approved, locals.user!.email);
		return {
			notice: {
				kind: approved ? ('success' as const) : ('warning' as const),
				message: approved
					? `Approved payment to ${merchant}.`
					: `Denied payment to ${merchant}. Reserved funds released.`
			}
		};
	}
};
