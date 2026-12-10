<script lang="ts">
	import Notice from '#lib/components/Notice.svelte';

	let { data, form } = $props();
</script>

<div class="head">
	<div>
		<h1>Spend policy</h1>
		<p class="muted small">
			Deterministic limits enforced in code outside the LLM before any payment rail is called.
		</p>
	</div>
	<a href="/api/export/policy" class="btn btn-sm">Download policy.yaml</a>
</div>

{#if form?.notice}
	<Notice kind={form.notice.kind} message={form.notice.message} />
{/if}

<div class="card block">
	<form method="POST">
		<div class="grid-2">
			<div class="field">
				<label for="currency">Base currency</label>
				<select id="currency" name="currency" value={data.policy.currency}>
					<option value="USD">USD</option>
					<option value="EUR">EUR</option>
					<option value="GBP">GBP</option>
					<option value="USDC">USDC</option>
				</select>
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
				<label for="perTransactionAuto">Auto-approve up to (per transaction)</label>
				<input
					id="perTransactionAuto"
					name="perTransactionAuto"
					value={(data.policy.perTransactionAutoCents / 100).toFixed(2)}
					required
				/>
			</div>
			<div class="field">
				<label for="requireHumanAbove">Require human approval above</label>
				<input
					id="requireHumanAbove"
					name="requireHumanAbove"
					value={(data.policy.requireHumanAboveCents / 100).toFixed(2)}
					required
				/>
			</div>
		</div>

		<div class="field">
			<label for="allowedDomains">Allowed domains (comma separated — leave blank to allow any)</label>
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
			<span>Emergency kill switch (block 100% of autonomous payments immediately)</span>
		</label>

		<details class="adv">
			<summary>Advanced settings (Agent ID & reservation TTLs)</summary>
			<div class="adv-body">
				<div class="grid-3">
					<div class="field">
						<label for="agentId">Default Agent ID</label>
						<input id="agentId" name="agentId" value={data.policy.agentId} required />
					</div>
					<div class="field">
						<label for="reservationTtlSeconds">Reservation TTL (s)</label>
						<input
							id="reservationTtlSeconds"
							name="reservationTtlSeconds"
							type="number"
							min="30"
							max="86400"
							value={data.policy.reservationTtlSeconds}
						/>
					</div>
					<div class="field">
						<label for="credentialTtlSeconds">Credential TTL (s)</label>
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
			</div>
		</details>

		<button type="submit" class="btn btn-primary" style="margin-top: 16px;">Save policy</button>
	</form>
</div>

<details class="block">
	<summary>Preview policy.yaml (compatible with perkfold-oss)</summary>
	<div class="card" style="margin-top: 10px;">
		<pre class="code-block">{data.policyYaml}</pre>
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
	.block {
		margin-bottom: 24px;
	}
	.small {
		font-size: 0.82rem;
	}
	.toggle-check {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 0.88rem;
		cursor: pointer;
		margin: 12px 0;
	}
	.toggle-check input {
		width: auto;
	}
	.adv {
		margin-top: 8px;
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
