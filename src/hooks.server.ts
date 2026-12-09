import type { Handle } from '@sveltejs/kit';
import { getSessionContext } from '$lib/server/db.ts';
import { SESSION_COOKIE_NAME } from '$lib/server/env.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE_NAME) ?? '';
	if (token) {
		const ctx = getSessionContext(token);
		if (ctx) {
			event.locals.user = ctx.user;
			event.locals.workspace = ctx.workspace;
		} else {
			event.locals.user = null;
			event.locals.workspace = null;
			event.cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
		}
	} else {
		event.locals.user = null;
		event.locals.workspace = null;
	}

	return resolve(event);
};
