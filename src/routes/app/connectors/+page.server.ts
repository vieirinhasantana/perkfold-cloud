import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { exportConnectorsYaml } from '#lib/domain/policy-engine.ts';
import type { AuthType, ConnectorType } from '#lib/domain/types.ts';
import {
	ALLOWED_AUTH_TYPES,
	ALLOWED_CONNECTOR_TYPES,
	validateWebhookUrl
} from '#lib/domain/validation.ts';
import {
	createConnector,
	deleteConnector,
	listConnectors,
	toggleConnector
} from '#lib/server/db.ts';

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
		const name = String(form.get('name') || '').trim().slice(0, 60);
		const type = String(form.get('type') || 'stripe').trim();
		const description = String(form.get('description') || '').trim().slice(0, 160);
		const endpointUrl = String(form.get('endpointUrl') || '').trim() || null;
		const currenciesRaw = String(form.get('currencies') || 'USD');
		const authType = String(form.get('authType') || 'bearer').trim();
		const authHeader = String(form.get('authHeader') || '').trim().slice(0, 60) || null;
		const secretEnvVar = String(form.get('secretEnvVar') || '').trim().slice(0, 60);
		const rawSecret = String(form.get('rawSecret') || '').trim();
		const network = String(form.get('network') || 'base-sepolia').trim().slice(0, 40);
		const asset = String(form.get('asset') || 'USDC').trim().toUpperCase().slice(0, 10);

		if (!ALLOWED_CONNECTOR_TYPES.has(type)) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Invalid rail type.' } });
		}
		if (!ALLOWED_AUTH_TYPES.has(authType)) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Invalid auth mode.' } });
		}
		if (!name || !rawSecret) {
			return fail(400, {
				notice: { kind: 'error' as const, message: 'Rail name and secret key are required.' }
			});
		}
		if (endpointUrl) {
			const urlErr = validateWebhookUrl(endpointUrl, { allowHttpInDev: true });
			if (urlErr) {
				return fail(400, { notice: { kind: 'error' as const, message: urlErr } });
			}
		}

		const supportedCurrencies = currenciesRaw
			.split(',')
			.map((s) => s.trim().toUpperCase())
			.filter((s) => /^[A-Z0-9]{2,6}$/.test(s));

		try {
			const created = createConnector({
				workspaceId: locals.workspace!.id,
				name,
				type: type as ConnectorType,
				description,
				endpointUrl,
				supportedCurrencies: supportedCurrencies.length ? supportedCurrencies : ['USD'],
				authType: authType as AuthType,
				authHeader,
				secretEnvVar,
				rawSecret,
				metadata: type === 'evm_crypto' ? { network, asset } : {}
			});
			return {
				notice: {
					kind: 'success' as const,
					message: `Connector "${created.name}" encrypted with AES-256-GCM and added to your vault.`
				}
			};
		} catch (err) {
			return fail(400, {
				notice: {
					kind: 'error' as const,
					message: err instanceof Error ? err.message : 'Could not save connector.'
				}
			});
		}
	},

	toggle: async ({ locals, request }) => {
		const form = await request.formData();
		const id = String(form.get('connectorId') || '');
		const name = String(form.get('connectorName') || 'Connector');
		if (!id) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing connector ID.' } });
		}
		toggleConnector(locals.workspace!.id, id);
		return {
			notice: {
				kind: 'info' as const,
				message: `Updated status for "${name}".`
			}
		};
	},

	remove: async ({ locals, request }) => {
		const form = await request.formData();
		const id = String(form.get('connectorId') || '');
		const name = String(form.get('connectorName') || 'Connector');
		if (!id) {
			return fail(400, { notice: { kind: 'error' as const, message: 'Missing connector ID.' } });
		}
		deleteConnector(locals.workspace!.id, id);
		return {
			notice: {
				kind: 'warning' as const,
				message: `Removed "${name}" from your vault.`
			}
		};
	}
};
