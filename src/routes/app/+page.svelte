<script lang="ts">
	import Notice from '#lib/components/Notice.svelte';
	import { formatMoneyFromCents } from '#lib/domain/money.ts';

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
			{
				mcpServers: {
					perkfold: {
						url: data.mcpEndpoint,
						headers: { Authorization: `Bearer ${token}` }
					}
				}
			},
			null,
			2
		)
	);

	let copied = $state(false);
	async function copySnippet() {
		try {
			await navigator.clipboard.writeText(snippet);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			copied = false;
		}
	}
</script>

{#if form?.notice}
	<Notice kind={form.notice.kind} message={form.notice.message} />
{/if}

<div class="top">
	<div class="spend-head">
		<span class="label">Today's spend</span>
		<h1>
			{money(data.dailyCommittedCents)}
			<span class="muted">of {money(data.policy.dailyHardCapCents)} daily cap</span>
		</h1>
		<div class="bar"><div class="fill" style="width: {pct}%"></div></div>
	</div>

	<form method="POST" action="?/toggleKillSwitch">
		<input type="hidden" name="enabled" value={String(!data.policy.killSwitch)} />
		<button
			type="submit"
			class="btn btn-sm"
			class:btn-red={!data.policy.killSwitch}
			class:btn-green={data.policy.killSwitch}
		>
			{data.policy.killSwitch ? 'Resume agents' : 'Pause all agents'}
		</button>
	</form>
</div>

{#if data.pending.length > 0}
	<section class="block">
		<h2>Needs your approval ({data.pending.length})</h2>
		{#each data.pending as p}
			<div class="card row pending-card">
				<div class="minw">
					<div class="row-title">
						<strong class="mono">{formatMoneyFromCents(p.amountCents, p.currency)}</strong>
						<span>to {p.merchant}</span>
					</div>
					<div class="muted small mono">{p.domain} · {p.rail}</div>
				</div>
				<div class="btns">
					<form method="POST" action="?/decide">
						<input type="hidden" name="eventId" value={p.id} />
						<input type="hidden" name="decision" value="approve" />
						<button type="submit" class="btn btn-sm btn-green">Approve</button>
					</form>
					<form method="POST" action="?/decide">
						<input type="hidden" name="eventId" value={p.id} />
						<input type="hidden" name="decision" value="deny" />
						<button type="submit" class="btn btn-sm btn-red">Deny</button>
					</form>
				</div>
			</div>
		{/each}
	</section>
{/if}

<section class="block">
	<div class="between">
		<h2>Connect your agent</h2>
		<a href="/app/connectors" class="muted small">
			{data.connectors.filter((c) => c.enabled).length} active rail(s) →
		</a>
	</div>
	<p class="muted small" style="margin: 0 0 12px;">
		Paste this MCP config into Claude, Cursor or your agent runtime. Payment secrets stay in the
		server vault.
	</p>

	<div class="code-wrap">
		<pre class="code-block">{snippet}</pre>
		<button type="button" class="btn btn-sm copy" onclick={copySnippet}>
			{copied ? '✓ Copied' : 'Copy'}
		</button>
	</div>

	<div class="key-bar">
		<form method="POST" action="?/createKey">
			<input type="hidden" name="label" value="MCP Key" />
			<button type="submit" class="btn btn-sm">Generate new MCP key</button>
		</form>
		<a href="/app/alerts" class="btn btn-sm">Configure alert webhooks</a>
	</div>

	{#if data.keys.length > 0}
		<details class="sub-details">
			<summary>Manage MCP keys ({data.keys.filter((k) => !k.revokedAt).length} active)</summary>
			<div class="card list" style="margin-top: 8px;">
				{#each data.keys as k}
					<div class="row slim">
						<span class="mono small">{k.prefix} <span class="muted">· {k.label}</span></span>
						{#if k.revokedAt}
							<span class="badge badge-red">Revoked</span>
						{:else}
							<form method="POST" action="?/revokeKey">
								<input type="hidden" name="keyId" value={k.id} />
								<button type="submit" class="btn btn-sm btn-red">Revoke</button>
							</form>
						{/if}
					</div>
				{/each}
			</div>
		</details>
	{/if}
</section>

<section class="block">
	<div class="between">
		<h2>Recent activity</h2>
		<a href="/app/approvals" class="muted small">View all →</a>
	</div>
	{#if data.events.length === 0}
		<div class="card muted small">No payments recorded yet.</div>
	{:else}
		<div class="card list">
			{#each data.events.slice(0, 5) as e}
				<div class="row slim">
					<div class="minw">
						<strong>{e.merchant}</strong>
						<div class="muted small mono">{e.domain} · {e.rail}</div>
					</div>
					<div class="end">
						<span class="mono">{formatMoneyFromCents(e.amountCents, e.currency)}</span>
						<span
							class="badge"
							class:badge-green={e.status === 'settled' || e.status === 'approved_human'}
							class:badge-amber={e.status === 'pending_human'}
							class:badge-red={e.status === 'blocked' ||
								e.status === 'tamper_blocked' ||
								e.status === 'denied'}
						>
							{e.status.replace('_', ' ')}
						</span>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</section>

<details class="block">
	<summary>Test a payment against your policy</summary>
	<div class="card" style="margin-top: 10px;">
		<form method="POST" action="?/simulatePayment" class="test-grid">
			<div class="field">
				<label for="sim-rail">Rail</label>
				<select id="sim-rail" name="rail">
					{#each data.connectors as c}
						<option value={c.name}>{c.name}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label for="sim-amount">Amount ({data.policy.currency})</label>
				<input id="sim-amount" name="amount" value="25.00" required />
			</div>
			<div class="field">
				<label for="sim-domain">Domain</label>
				<input id="sim-domain" name="domain" value="api.openai.com" required />
			</div>
			<div class="field">
				<label for="sim-idem">Idempotency key</label>
				<input id="sim-idem" name="idempotencyKey" value={`test-${data.events.length + 1}`} required />
			</div>
			<input type="hidden" name="merchant" value="Test Merchant" />
			<input type="hidden" name="category" value="" />
			<input type="hidden" name="currency" value={data.policy.currency} />
			<button type="submit" class="btn btn-primary btn-sm">Run test</button>
		</form>
	</div>
</details>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 16px;
		margin-bottom: 28px;
		flex-wrap: wrap;
	}
	.spend-head {
		flex: 1;
		min-width: 240px;
	}
	.label {
		font-size: 0.74rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted);
		font-weight: 600;
	}
	h1 {
		margin: 4px 0 10px;
		font-size: 1.9rem;
		letter-spacing: -0.03em;
	}
	h1 .muted {
		font-size: 0.96rem;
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
		margin-bottom: 28px;
	}
	.between {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.minw {
		min-width: 0;
	}
	.row-title {
		display: flex;
		align-items: baseline;
		gap: 6px;
		flex-wrap: wrap;
	}
	.pending-card {
		margin-bottom: 8px;
		padding: 14px 18px;
		border-color: rgba(251, 191, 36, 0.35);
	}
	.list {
		padding: 0;
	}
	.slim {
		padding: 12px 16px;
		border-bottom: 1px solid var(--border);
		font-size: 0.88rem;
	}
	.list .slim:last-child {
		border-bottom: none;
	}
	.end {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-shrink: 0;
	}
	.btns {
		display: flex;
		gap: 8px;
	}
	.small {
		font-size: 0.8rem;
	}
	.code-wrap {
		position: relative;
		margin-bottom: 12px;
	}
	.copy {
		position: absolute;
		top: 10px;
		right: 10px;
	}
	.key-bar {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	.sub-details {
		margin-top: 10px;
	}
	summary {
		cursor: pointer;
		color: var(--muted);
		font-size: 0.86rem;
		font-weight: 500;
	}
	.test-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
		align-items: end;
	}
	.test-grid .field {
		margin-bottom: 0;
	}
	@media (max-width: 640px) {
		.test-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
