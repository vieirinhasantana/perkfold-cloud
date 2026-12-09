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

	const response = await resolve(event);

	// Security headers - independent of hosting
	const isDevelopment = process.env.NODE_ENV !== 'production';
	const isHttps = event.request.headers.get('x-forwarded-proto') === 'https';

	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set(
		'Strict-Transport-Security',
		'max-age=31536000; includeSubDomains; preload'
	);
	response.headers.set(
		'Content-Security-Policy',
		"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; frame-src 'none'; connect-src 'self';"
	);
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

	// Force HTTPS in production (redirect from HTTP to HTTPS)
	if (!isDevelopment && !isHttps) {
		const url = new URL(event.request.url);
		url.protocol = 'https:';
		url.host = event.request.headers.get('host') || url.host;
		return Response.redirect(url.toString(), 308);
	}

	return response;
};
