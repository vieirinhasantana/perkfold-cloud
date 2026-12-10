import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { getPolicy, listAuditEvents } from '#lib/server/db.ts';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	if (!locals.user || !locals.workspace) {
		throw redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	}

	const policy = getPolicy(locals.workspace.id);
	const pendingCount = listAuditEvents(locals.workspace.id, 100).filter(
		(e) => e.status === 'pending_human'
	).length;

	return {
		user: locals.user,
		workspace: locals.workspace,
		killSwitch: policy.killSwitch,
		pendingCount
	};
};
