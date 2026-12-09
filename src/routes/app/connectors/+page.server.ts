import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { exportConnectorsYaml } from '$lib/domain/policy-engine.ts';
import type { AuthType, ConnectorType } from '$lib/domain/types.ts';
import {
	createConnector,
	deleteConnector,
	listConnectors,
	toggleConnector
} from '$lib/server/db.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const connectors = listConnectors(locals.workspace!.id);
	return {
		connectors,
		connectorsYaml: exportConnectorsYaml(connectors)
	};
};

export const actions: Actions = {
	addConnector: async ({ locals, request }) => {
		const form = await request.formData();
		const name = String(form.get('name') || '').trim();
		const type = String(form.get('type') || 'webhook') as ConnectorType;
		const description = String(form.get('description') || '').trim();
		const endpointUrl = String(form.get('endpointUrl') || '').trim() || null;
		const currenciesRaw = String(form.get('currencies') || 'USD');
		const authType = String(form.get('authType') || 'bearer') as AuthType;
		const authHeader = String(form.get('authHeader') || '').trim() || null;
		const secretEnvVar = String(form.get('secretEnvVar') || '').trim();
		const rawSecret = String(form.get('rawSecret') || '').trim();
		const network = String(form.get('network') || 'base-sepolia').trim();
		const asset = String(form.get('asset') || 'USDC').trim();

		const supportedCurrencies = currenciesRaw
			.split(',')
			.map((s) => s.trim().toUpperCase())
			.filter(Boolean);

		if (!name || !rawSecret) {
			return fail(400, { error: 'Enter a rail name and a secret credential.' });
		}

		try {
			createConnector({
				workspaceId: locals.workspace!.id,
				name,
				type,
				description,
				endpointUrl,
				supportedCurrencies,
				authType,
				authHeader,
				secretEnvVar,
				rawSecret,
				metadata: type === 'evm_crypto' ? { network, asset } : {}
			});
			return { success: true };
		} catch (err) {
			return fail(400, {
				error: err instanceof Error ? err.message : 'Could not save connector.'
			});
		}
	},

	toggle: async ({ locals, request }) => {
		const form = await request.formData();
		const id = String(form.get('connectorId') || '');
		if (id) toggleConnector(locals.workspace!.id, id);
		return { toggled: true };
	},

	remove: async ({ locals, request }) => {
		const form = await request.formData();
		const id = String(form.get('connectorId') || '');
		if (id) deleteConnector(locals.workspace!.id, id);
		return { removed: true };
	}
};
