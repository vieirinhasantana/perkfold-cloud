<script lang="ts">
	let { data, form } = $props();
</script>

<div class="head">
	<div>
		<h1>Spend policy</h1>
		<p class="muted">
			Every rule below runs in deterministic code outside the model, protecting you from prompt injection and hallucinated payments.
		</p>
	</div>
	<a href="/api/export/policy" class="btn btn-sm">Download policy.yaml</a>
</div>

{#if form?.error}
	<div class="alert alert-error">{form.error}</div>
{/if}
{#if form?.saved}
	<div class="alert alert-success">Policy updated.</div>
{/if}

<div class="grid-2">
	<div class="card">
		<form method="POST">
			<div class="grid-2">
				<div class="field">
					<label for="agentId">Agent ID</label>
					<input id="agentId" name="agentId" value={data.policy.agentId} required />
				</div>
				<div class="field">
					<label for="currency">Base currency</label>
					<select id="currency" name="currency" value={data.policy.currency}>
						<option value="USD">USD</option>
						<option value="GBP">GBP</option>
						<option value="EUR">EUR</option>
						<option value="USDC">USDC</option>
					</select>
				</div>
			</div>

			<div class="grid-3">
				<div class="field">
					<label for="perTransactionAuto">Auto-approve up to</label>
					<input
						id="perTransactionAuto"
						name="perTransactionAuto"
						value={(data.policy.perTransactionAutoCents / 100).toFixed(2)}
						required
					/>
				</div>
				<div class="field">
					<label for="requireHumanAbove">Require human above</label>
					<input
						id="requireHumanAbove"
						name="requireHumanAbove"
						value={(data.policy.requireHumanAboveCents / 100).toFixed(2)}
						required
					/>
				</div>
				<div class="field">
					<label for="dailyHardCap">Daily hard cap</label>
					<input
						id="dailyHardCap"
						name="dailyHardCap"
						value={(data.policy.dailyHardCapCents / 100).toFixed(2)}
						required
					/>
				</div>
			</div>

			<div class="grid-2">
				<div class="field">
					<label for="reservationTtlSeconds">Reservation TTL (seconds)</label>
					<input
						id="reservationTtlSeconds"
						name="reservationTtlSeconds"
						type="number"
						min="30"
						value={data.policy.reservationTtlSeconds}
					/>
				</div>
				<div class="field">
					<label for="credentialTtlSeconds">Scoped credential TTL (s)</label>
					<input
						id="credentialTtlSeconds"
						name="credentialTtlSeconds"
						type="number"
						min="30"
						max="3600"
						value={data.policy.credentialTtlSeconds}
					/>
				</div>
			</div>

			<div class="field">
				<label for="allowedDomains">Allowed domains (comma separated)</label>
				<textarea id="allowedDomains" name="allowedDomains" rows="2"
					>{data.policy.allowedDomains.join(', ')}</textarea
				>
			</div>

			<div class="field">
				<label for="blockedCategories">Blocked categories (comma separated)</label>
				<textarea id="blockedCategories" name="blockedCategories" rows="2"
					>{data.policy.blockedCategories.join(', ')}</textarea
				>
			</div>

			<label class="toggle-check">
				<input type="checkbox" name="killSwitch" checked={data.policy.killSwitch} />
				<span>Kill switch (blocks all payments immediately)</span>
			</label>

			<button type="submit" class="btn btn-primary" style="margin-top: 14px;">
				Save policy
			</button>
		</form>
	</div>

	<div class="card">
		<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
			<h2 style="margin: 0;">Generated policy.yaml</h2>
			<span class="badge badge-blue">perkfold-oss v1.0</span>
		</div>
		<pre class="code-block">{data.policyYaml}</pre>
	</div>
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
	.toggle-check {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 0.88rem;
		cursor: pointer;
	}
	.toggle-check input {
		width: auto;
	}
</style>
