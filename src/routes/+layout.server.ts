import type { LayoutServerLoad } from './$types';
import { getConfiguredOAuthProviders, getServerEnv } from '$lib/server/env.ts';

export const load: LayoutServerLoad = async ({ locals }) => {
	const env = getServerEnv();
	return {
		user: locals.user,
		workspace: locals.workspace,
		oauthProviders: getConfiguredOAuthProviders(),
		allowDemoLogin: env.allowDemoLogin
	};
};
