<script lang="ts">
	let { data, form } = $props();

	let selectedType = $state('stripe');
</script>

<div class="head">
	<div>
		<h1>Connectors (bring your own credentials)</h1>
		<p class="muted">
			Connect your own accounts (Stripe, USDC, PayPal, Brex, Ramp or any webhook). Credentials are encrypted with <strong>AES-256-GCM</strong> in the server vault.
		</p>
	</div>
	<a href="/api/export/connectors" class="btn btn-sm">Download connectors.yaml</a>
</div>

{#if form?.error}
	<div class="alert alert-error">{form.error}</div>
{/if}
{#if form?.success}
	<div class="alert alert-success">Connector saved and encrypted in the vault.</div>
{/if}

<div class="grid-2" style="margin-bottom: 20px;">
	<div class="card">
		<h2 style="margin-top: 0;">Add a connector</h2>

		<form method="POST" action="?/addConnector">
			<div class="grid-2">
				<div class="field">
					<label for="type">Rail type</label>
					<select id="type" name="type" bind:value={selectedType}>
						<option value="pix">Local rail via webhook (Pix, SEPA, UPI...)</option>
						<option value="stripe">Stripe (PaymentIntents & Issuing)</option>
						<option value="evm_crypto">EVM Crypto (Base USDC / x402)</option>
						<option value="brex">Brex (Corporate Card / Bill Pay)</option>
						<option value="ramp">Ramp (Corporate Spend)</option>
						<option value="paypal">PayPal Payouts</option>
						<option value="webhook">Custom HTTP webhook</option>
					</select>
				</div>

				<div class="field">
					<label for="name">Rail name (ID the agent uses)</label>
					<input
						id="name"
						name="name"
						required
						placeholder={selectedType === 'pix' ? 'local-rail' : 'brex-corp'}
					/>
				</div>
			</div>

			<div class="field">
				<label for="description">Description</label>
				<input
					id="description"
					name="description"
					placeholder="e.g. Main payouts account"
				/>
			</div>

			<div class="grid-2">
				<div class="field">
					<label for="endpointUrl">Endpoint / RPC URL</label>
					<input
						id="endpointUrl"
						name="endpointUrl"
						placeholder={selectedType === 'evm_crypto'
							? 'https://sepolia.base.org'
							: 'https://bridge.yourco.com/v1/transfers'}
					/>
				</div>
				<div class="field">
					<label for="currencies">Supported currencies (comma separated)</label>
					<input
						id="currencies"
						name="currencies"
						value={selectedType === 'pix'
							? 'USD'
							: selectedType === 'evm_crypto'
								? 'USDC'
								: 'USD'}
					/>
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

			<div class="grid-2">
				<div class="field">
					<label for="authType">Outbound auth mode</label>
					<select id="authType" name="authType">
						<option value="hmac_sha256">HMAC-SHA256 (signed payload)</option>
						<option value="bearer">Bearer Token</option>
						<option value="header">Custom Header (X-API-Key)</option>
						<option value="private_key">EVM private key (signer)</option>
					</select>
				</div>

				<div class="field">
					<label for="secretEnvVar">ENV variable name (for YAML export)</label>
					<input id="secretEnvVar" name="secretEnvVar" placeholder="BRIDGE_HMAC_SECRET" />
				</div>
			</div>

			<div class="field">
				<label for="rawSecret">Secret / API key (AES-256-GCM encrypted server-side)</label>
				<input
					id="rawSecret"
					name="rawSecret"
					type="password"
					required
					placeholder="sk_live_... or HMAC secret..."
				/>
			</div>

			<button type="submit" class="btn btn-primary">Encrypt and connect</button>
		</form>
	</div>

	<div class="card">
		<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
			<h2 style="margin: 0;">connectors.yaml preview</h2>
			<span class="badge badge-green">Zero Raw Secrets</span>
		</div>
		<p class="muted" style="font-size: 0.84rem;">
			Compatible with the open-source engine. Secrets are never exported in plain text.
		</p>
		<pre class="code-block">{data.connectorsYaml}</pre>
	</div>
</div>

<div class="card table-wrap">
	<h2 style="margin-top: 0;">Connector vault ({data.connectors.length})</h2>
	<table>
		<thead>
			<tr>
				<th>Rail</th>
				<th>Type / currencies</th>
				<th>Credential</th>
				<th>Status</th>
				<th>Actions</th>
			</tr>
		</thead>
		<tbody>
			{#each data.connectors as c}
				<tr>
					<td>
						<strong class="mono">{c.name}</strong>
						<div class="muted" style="font-size: 0.78rem;">{c.description}</div>
					</td>
					<td>
						<span class="badge badge-blue">{c.type}</span>
						<span class="mono muted" style="font-size: 0.78rem; margin-left: 6px;">
							{c.supportedCurrencies.join(', ')}
						</span>
					</td>
					<td>
						<div class="mono" style="font-size: 0.8rem;">{c.maskedSecret}</div>
						<small class="muted mono">{c.secretEnvVar}</small>
					</td>
					<td>
						<span class="badge" class:badge-green={c.enabled} class:badge-red={!c.enabled}>
							{c.enabled ? 'Active' : 'Paused'}
						</span>
					</td>
					<td>
						<div style="display: flex; gap: 6px;">
							<form method="POST" action="?/toggle">
								<input type="hidden" name="connectorId" value={c.id} />
								<button type="submit" class="btn btn-sm">
									{c.enabled ? 'Pause' : 'Enable'}
								</button>
							</form>
							<form method="POST" action="?/remove">
								<input type="hidden" name="connectorId" value={c.id} />
								<button type="submit" class="btn btn-sm btn-red">Remove</button>
							</form>
						</div>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 18px;
	}
	.head h1 {
		margin: 0 0 4px;
		font-size: 1.5rem;
	}
	.head p {
		margin: 0;
		max-width: 720px;
	}
</style>
