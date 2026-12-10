<script lang="ts">
	import Notice from '#lib/components/Notice.svelte';

	let { data, form } = $props();
	let selectedType = $state('stripe');
</script>

<div class="head">
	<div>
		<h1>Connectors</h1>
		<p class="muted small">
			Connect your own payment accounts. Secrets are encrypted with AES-256-GCM and never leave the
			server.
		</p>
	</div>
	<a href="/api/export/connectors" class="btn btn-sm">Download connectors.yaml</a>
</div>

{#if form?.notice}
	<Notice kind={form.notice.kind} message={form.notice.message} />
{/if}

<section class="block">
	<h2>Active vault ({data.connectors.length})</h2>
	{#if data.connectors.length === 0}
		<div class="card muted small">No payment rails connected yet. Add your first one below.</div>
	{:else}
		<div class="stack">
			{#each data.connectors as c}
				<div class="card conn-row">
					<div class="conn-info">
						<div class="conn-title">
							<strong class="mono">{c.name}</strong>
							<span class="badge badge-blue">{c.type}</span>
							<span class="badge" class:badge-green={c.enabled} class:badge-red={!c.enabled}>
								{c.enabled ? 'Active' : 'Paused'}
							</span>
						</div>
						<div class="muted small">
							{c.description} · <span class="mono">{c.supportedCurrencies.join(', ')}</span>
						</div>
						<div class="muted small mono">
							Secret: {c.maskedSecret} ({c.secretEnvVar})
						</div>
					</div>
					<div class="conn-actions">
						<form method="POST" action="?/toggle">
							<input type="hidden" name="connectorId" value={c.id} />
							<input type="hidden" name="connectorName" value={c.name} />
							<button type="submit" class="btn btn-sm">{c.enabled ? 'Pause' : 'Enable'}</button>
						</form>
						<form method="POST" action="?/remove">
							<input type="hidden" name="connectorId" value={c.id} />
							<input type="hidden" name="connectorName" value={c.name} />
							<button type="submit" class="btn btn-sm btn-red">Remove</button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</section>

<section class="block">
	<h2>Add a connector</h2>
	<div class="card">
		<form method="POST" action="?/addConnector">
			<div class="grid-2">
				<div class="field">
					<label for="type">Provider / rail type</label>
					<select id="type" name="type" bind:value={selectedType}>
						<option value="stripe">Stripe (PaymentIntents & Issuing)</option>
						<option value="evm_crypto">EVM Crypto (Base USDC / x402)</option>
						<option value="brex">Brex (Corporate Card / Bill Pay)</option>
						<option value="ramp">Ramp (Corporate Spend)</option>
						<option value="paypal">PayPal Payouts</option>
						<option value="webhook">Custom HTTP Webhook</option>
						<option value="pix">Local Rail Bridge (SEPA, Pix, UPI)</option>
					</select>
				</div>

				<div class="field">
					<label for="name">Rail ID (used by your agent)</label>
					<input
						id="name"
						name="name"
						required
						placeholder={selectedType === 'stripe' ? 'stripe-prod' : `${selectedType}-main`}
					/>
				</div>
			</div>

			<div class="field">
				<label for="rawSecret">API key or signing secret (AES-256-GCM encrypted)</label>
				<input
					id="rawSecret"
					name="rawSecret"
					type="password"
					required
					autocomplete="off"
					placeholder="sk_live_... or webhook signing secret"
				/>
			</div>

			{#if selectedType !== 'stripe'}
				<div class="field">
					<label for="endpointUrl">
						{selectedType === 'evm_crypto' ? 'EVM RPC URL' : 'HTTPS Endpoint URL'}
					</label>
					<input
						id="endpointUrl"
						name="endpointUrl"
						type="url"
						placeholder={selectedType === 'evm_crypto'
							? 'https://sepolia.base.org'
							: 'https://api.your-bridge.com/v1/payments'}
					/>
				</div>
			{/if}

			<details class="adv">
				<summary>Advanced options (currencies, auth mode, ENV name)</summary>
				<div class="adv-body">
					<div class="grid-2">
						<div class="field">
							<label for="currencies">Currencies (comma separated)</label>
							<input
								id="currencies"
								name="currencies"
								value={selectedType === 'evm_crypto' ? 'USDC' : 'USD'}
							/>
						</div>
						<div class="field">
							<label for="authType">Outbound auth</label>
							<select id="authType" name="authType">
								<option value="bearer">Bearer token</option>
								<option value="hmac_sha256">HMAC-SHA256 signature</option>
								<option value="header">Custom header (X-API-Key)</option>
								<option value="private_key">EVM signer key</option>
							</select>
						</div>
					</div>
					<div class="grid-2">
						<div class="field">
							<label for="secretEnvVar">ENV var name (for YAML export)</label>
							<input id="secretEnvVar" name="secretEnvVar" placeholder="PERKFOLD_RAIL_SECRET" />
						</div>
						<div class="field">
							<label for="description">Short description</label>
							<input id="description" name="description" placeholder="Production payouts account" />
						</div>
					</div>
					{#if selectedType === 'evm_crypto'}
						<div class="grid-2">
							<div class="field">
								<label for="network">EVM network</label>
								<input id="network" name="network" value="base-sepolia" />
							</div>
							<div class="field">
								<label for="asset">Token</label>
								<input id="asset" name="asset" value="USDC" />
							</div>
						</div>
					{/if}
				</div>
			</details>

			<button type="submit" class="btn btn-primary" style="margin-top: 14px;">
				Encrypt and connect
			</button>
		</form>
	</div>
</section>

<details class="block">
	<summary>Preview connectors.yaml (for self-hosting — no raw secrets exported)</summary>
	<div class="card" style="margin-top: 10px;">
		<pre class="code-block">{data.connectorsYaml}</pre>
	</div>
</details>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 22px;
	}
	.head h1 {
		margin: 0 0 4px;
		font-size: 1.55rem;
	}
	.head p {
		margin: 0;
	}
	h2 {
		margin: 0 0 10px;
		font-size: 1rem;
	}
	.block {
		margin-bottom: 28px;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.conn-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
		flex-wrap: wrap;
		padding: 16px 18px;
	}
	.conn-info {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}
	.conn-title {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.conn-actions {
		display: flex;
		gap: 8px;
		flex-shrink: 0;
	}
	.small {
		font-size: 0.8rem;
	}
	.adv {
		margin-top: 6px;
	}
	summary {
		cursor: pointer;
		color: var(--muted);
		font-size: 0.85rem;
		font-weight: 500;
	}
	.adv-body {
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--border);
	}
</style>
