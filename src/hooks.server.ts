import type { Handle } from '@sveltejs/kit';
import { getSessionContext } from '#lib/server/db.ts';
import { SESSION_COOKIE_NAME } from '#lib/server/env.ts';

function buildCsp(isProd: boolean): string {
	const directives = [
		"default-src 'self'",
		"script-src 'self' 'unsafe-inline'",
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data: https:",
		"font-src 'self' data:",
		"connect-src 'self'",
		"frame-ancestors 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"object-src 'none'"
	];
	if (isProd) {
		directives.push('upgrade-insecure-requests');
	}
	return directives.join('; ');
}

export const handle: Handle = async ({ event, resolve }) => {
	const isProd = process.env.NODE_ENV === 'production';
	const forwardedProto = event.request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
	const isHttps = forwardedProto === 'https' || event.url.protocol === 'https:';

	// Force HTTPS in production (except internal health checks).
	if (isProd && !isHttps && event.url.pathname !== '/api/health') {
		const target = new URL(event.url.toString());
		target.protocol = 'https:';
		const forwardedHost = event.request.headers.get('host');
		if (forwardedHost) target.host = forwardedHost;
		return new Response(null, {
			status: 308,
			headers: {
				Location: target.toString(),
				'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload'
			}
		});
	}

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

	response.headers.set('Content-Security-Policy', buildCsp(isProd));
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	if (isProd) {
		response.headers.set(
			'Strict-Transport-Security',
			'max-age=63072000; includeSubDomains; preload'
		);
	}

	return response;
};
