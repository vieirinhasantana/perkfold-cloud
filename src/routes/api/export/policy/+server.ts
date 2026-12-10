import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { exportPolicyYaml } from '#lib/domain/policy-engine.ts';
import { getPolicy } from '#lib/server/db.ts';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.workspace) {
		throw error(401, 'Unauthorized');
	}
	const yamlText = exportPolicyYaml(getPolicy(locals.workspace.id));
	return new Response(yamlText, {
		headers: {
			'Content-Type': 'application/yaml; charset=utf-8',
			'Content-Disposition': 'attachment; filename="policy.yaml"'
		}
	});
};
