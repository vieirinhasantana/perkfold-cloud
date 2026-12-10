<script lang="ts">
	import { formatMoneyFromCents } from '$lib/domain/money.ts';

	let { data, form } = $props();

	let pct = $derived(
		data.policy.dailyHardCapCents > 0
			? Math.min(100, Math.round((data.dailyCommittedCents / data.policy.dailyHardCapCents) * 100))
			: 0
	);
	let money = (c: number) => formatMoneyFromCents(c, data.policy.currency);

	let token = $derived(form?.createdKey || 'YOUR_MCP_KEY');
	let snippet = $derived(
		JSON.stringify(
			{ mcpServers: { perkfold: { url: data.mcpEndpoint, headers: { Authorization: `Bearer ${token}` } } } },
			null,
			2
		)
	);
	let copied = $state(false);
	async function copy() {
		await navigator.clipboard.writeText(snippet);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="top">
	<div>
		<h1>{money(data.dailyCommittedCents)} <span class="muted">of {money(data.policy.dailyHardCapCents)} today</span></h1>
		<div class="bar"><div class="fill" style="width: {pct}%"></div></div>
	</div>
	<form method="POST" action="?/toggleKillSwitch">
		<input type="hidden" name="enabled" value={String(!data.policy.killSwitch)} />
		<button type="submit" class="btn btn-sm" class:btn-red={!data.policy.killSwitch} class:btn-green={data.policy.killSwitch}>
			{data.policy.killSwitch ? 'Resume agents' : 'Pause all agents'}
		</button>
	</form>
</div>

{#if data.pending.length > 0}
	<section class="block">
		<h2>Needs your approval</h2>
		{#each data.pending as p}
			<div class="card row">
				<div>
					<strong class="mono">{money(p.amountCents)}</strong> to {p.merchant}
					<div class="muted small">{p.domain}</div>
				</div>
				<div class="btns">
					<form method="POST" action="?/decide">
						<input type="hidden" name="eventId" value={p.id} />
						<input type="hidden" name="decision" value="approve" />
						<button class="btn btn-sm btn-green">Approve</button>
					</form>
					<form method="POST" action="?/decide">
						<input type="hidden" name="eventId" value={p.id} />
						<input type="hidden" name="decision" value="deny" />
						<button class="btn btn-sm btn-red">Deny</button>
					</form>
				</div>
			</div>
		{/each}
	</section>
{/if}

<section class="block">
	<h2>Connect your agent</h2>
	<p class="muted small">Paste this into Claude, Cursor or any MCP client. No payment keys ever reach the agent.</p>
	{#if form?.createdKey}
		<div class="alert alert-success">New key created. Copy it now, it is shown once.</div>
	{/if}
	<div class="code-wrap">
		<pre class="code-block">{snippet}</pre>
		<button class="btn btn-sm copy" onclick={copy}>{copied ? 'Copied' : 'Copy'}</button>
	</div>
	<form method="POST" action="?/createKey" class="inline">
		<input type="hidden" name="label" value="MCP key" />
		<button class="btn btn-sm">Create new key</button>
	</form>
	{#if data.keys.length}
		<details>
			<summary>Manage keys ({data.keys.filter((k) => !k.revokedAt).length} active)</summary>
			{#each data.keys as k}
				<div class="row slim">
					<span class="mono small">{k.prefix} <span class="muted">· {k.label}</span></span>
					{#if k.revokedAt}
						<span class="badge badge-red">Revoked</span>
					{:else}
						<form method="POST" action="?/revokeKey">
							<input type="hidden" name="keyId" value={k.id} />
							<button class="btn btn-sm">Revoke</button>
						</form>
					{/if}
				</div>
			{/each}
		</details>
	{/if}
</section>

<section class="block">
	<div class="between">
		<h2>Recent activity</h2>
		<a href="/app/approvals" class="muted small">View all →</a>
	</div>
	{#if data.events.length === 0}
		<p class="muted">No payments yet.</p>
	{:else}
		<div class="card list">
			{#each data.events.slice(0, 5) as e}
				<div class="row slim">
					<div>
						<strong>{e.merchant}</strong>
						<span class="muted small mono"> {e.domain}</span>
					</div>
					<div class="end">
						<span class="mono">{formatMoneyFromCents(e.amountCents, e.currency)}</span>
						<span
							class="badge"
							class:badge-green={e.status === 'settled' || e.status === 'approved_human'}
							class:badge-amber={e.status === 'pending_human'}
							class:badge-red={e.status === 'blocked' || e.status === 'tamper_blocked' || e.status === 'denied'}
							>{e.status.replace('_', ' ')}</span
						>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</section>

<details class="block">
	<summary>Test a payment against your policy</summary>
	{#if form?.simError}<div class="alert alert-error">{form.simError}</div>{/if}
	{#if form?.simResult}
		<div
			class="alert"
			class:alert-success={form.simResult.decision === 'approved'}
			class:alert-error={form.simResult.decision === 'denied'}
			class:alert-info={form.simResult.decision === 'pending_human'}
		>
			<strong>{form.simResult.status.replace('_', ' ')}</strong>{form.replayed ? ' (replay)' : ''}: {form.simResult.reason}
		</div>
	{/if}
	<form method="POST" action="?/simulatePayment" class="test">
		<select name="rail">
			{#each data.connectors as c}<option value={c.name}>{c.name}</option>{/each}
		</select>
		<input name="amount" value="25.00" aria-label="Amount" />
		<input name="domain" value="api.openai.com" aria-label="Domain" />
		<input name="idempotencyKey" value={`test-${data.events.length + 1}`} aria-label="Idempotency key" />
		<input type="hidden" name="merchant" value="Test merchant" />
		<input type="hidden" name="category" value="" />
		<input type="hidden" name="currency" value={data.policy.currency} />
		<button class="btn btn-primary btn-sm">Run</button>
	</form>
</details>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 16px;
		margin-bottom: 28px;
	}
	.top > div {
		flex: 1;
	}
	h1 {
		margin: 0 0 10px;
		font-size: 1.9rem;
		letter-spacing: -0.03em;
	}
	h1 .muted {
		font-size: 1rem;
		font-weight: 500;
	}
	h2 {
		margin: 0 0 10px;
		font-size: 1rem;
	}
	.bar {
		height: 6px;
		border-radius: 99px;
		background: var(--panel-2);
		overflow: hidden;
	}
	.fill {
		height: 100%;
		background: linear-gradient(90deg, var(--accent), var(--accent-2));
	}
	.block {
		margin-bottom: 30px;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}
	.card.row {
		margin-bottom: 8px;
		padding: 14px 18px;
		border-color: rgba(251, 191, 36, 0.35);
	}
	.slim {
		padding: 11px 16px;
		border-bottom: 1px solid var(--border);
		font-size: 0.88rem;
	}
	.list {
		padding: 0;
	}
	.list .slim:last-child {
		border-bottom: none;
	}
	.end {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.btns {
		display: flex;
		gap: 6px;
	}
	.small {
		font-size: 0.8rem;
	}
	.between {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.code-wrap {
		position: relative;
		margin-bottom: 10px;
	}
	.copy {
		position: absolute;
		top: 10px;
		right: 10px;
	}
	.inline {
		display: inline-block;
	}
	summary {
		cursor: pointer;
		color: var(--muted);
		font-size: 0.86rem;
		margin: 10px 0;
	}
	.test {
		display: grid;
		grid-template-columns: 1fr 100px 1.2fr 1.2fr auto;
		gap: 8px;
		margin-top: 10px;
	}
	@media (max-width: 700px) {
		.test {
			grid-template-columns: 1fr 1fr;
		}
		.top {
			flex-direction: column;
			align-items: stretch;
		}
	}
</style>
