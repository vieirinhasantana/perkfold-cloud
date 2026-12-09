<script lang="ts">
	import { formatMoneyFromCents } from '$lib/domain/money.ts';

	let { data, form } = $props();

	let pctUsed = $derived(
		data.policy.dailyHardCapCents > 0
			? Math.min(100, Math.round((data.dailyCommittedCents / data.policy.dailyHardCapCents) * 100))
			: 0
	);

	let activeKeyHint = $derived(
		form?.createdKey || data.keys.find((k) => !k.revokedAt)?.prefix || 'pf_mcp_create_key'
	);

	let mcpConfigJson = $derived(
		JSON.stringify(
			{
				mcpServers: {
					'perkfold-cloud': {
						url: data.mcpEndpoint,
						headers: {
							Authorization: `Bearer ${activeKeyHint}`
						}
					}
				}
			},
			null,
			2
		)
	);
</script>

<div class="page-head">
	<div>
		<h1>Overview · {data.workspace.name}</h1>
		<p class="muted">
			Zero custody: credentials stay encrypted on the server. Your agent only talks to the MCP endpoint below.
		</p>
	</div>

	<form method="POST" action="?/toggleKillSwitch">
		<input type="hidden" name="enabled" value={String(!data.policy.killSwitch)} />
		<button type="submit" class="btn" class:btn-red={!data.policy.killSwitch} class:btn-green={data.policy.killSwitch}>
			{data.policy.killSwitch ? 'Re-enable agent spend' : 'Activate kill switch'}
		</button>
	</form>
</div>

<div class="grid-4" style="margin-bottom: 18px;">
	<div class="card kpi">
		<span class="kpi-label">Committed today</span>
		<strong class="kpi-val">{formatMoneyFromCents(data.dailyCommittedCents, data.policy.currency)}</strong>
		<small class="muted">
			Daily cap: {formatMoneyFromCents(data.policy.dailyHardCapCents, data.policy.currency)} ({pctUsed}%)
		</small>
		<div class="bar"><div class="bar-fill" style="width: {pctUsed}%;"></div></div>
	</div>

	<div class="card kpi">
		<span class="kpi-label">Active connectors</span>
		<strong class="kpi-val">{data.connectors.filter((c) => c.enabled).length}</strong>
		<small class="muted">
			<a href="/app/connectors" style="color: var(--accent);">Manage vault →</a>
		</small>
	</div>

	<div class="card kpi">
		<span class="kpi-label">Pending approvals</span>
		<strong class="kpi-val" style="color: var(--amber);">{data.pendingCount}</strong>
		<small class="muted">
			<a href="/app/approvals" style="color: var(--accent);">Review queue →</a>
		</small>
	</div>

	<div class="card kpi">
		<span class="kpi-label">Blocked attempts</span>
		<strong class="kpi-val" style="color: var(--red);">{data.blockedCount}</strong>
		<small class="muted">Stopped before the bank</small>
	</div>
</div>

<div class="grid-2" style="margin-bottom: 18px;">
	<div class="card">
		<div class="card-head">
			<h2>Connect your agent via MCP</h2>
			<span class="badge badge-blue">MCP Streamable HTTP</span>
		</div>
		<p class="muted" style="font-size: 0.85rem;">
			Paste this into Claude Desktop, Cursor or any MCP client. No bank or card keys ever reach the agent.
		</p>

		{#if form?.createdKey}
			<div class="alert alert-success">
				<strong>New MCP key created. Copy it now, it will not be shown again:</strong>
				<div class="mono" style="margin-top: 6px; word-break: break-all;">{form.createdKey}</div>
			</div>
		{/if}

		<pre class="code-block">{mcpConfigJson}</pre>

		<form method="POST" action="?/createKey" class="inline-form" style="margin-top: 14px;">
			<input name="label" placeholder="Key label (e.g. Finance agent, prod)" required />
			<button type="submit" class="btn btn-primary btn-sm">Create MCP key</button>
		</form>

		<div class="keys-list">
			{#each data.keys as key}
				<div class="key-row">
					<div>
						<strong>{key.label}</strong>
						<div class="mono muted" style="font-size: 0.78rem;">{key.prefix}</div>
					</div>
					{#if key.revokedAt}
						<span class="badge badge-red">Revoked</span>
					{:else}
						<form method="POST" action="?/revokeKey">
							<input type="hidden" name="keyId" value={key.id} />
							<button type="submit" class="btn btn-sm btn-red">Revoke</button>
						</form>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<div class="card">
		<div class="card-head">
			<h2>Test the policy engine live</h2>
			<span class="badge badge-green">PolicyEngine Real</span>
		</div>
		<p class="muted" style="font-size: 0.85rem;">
			Simulate a <code class="mono">perkfold_pay</code> call against your real workspace rules. Reuse the same <code class="mono">idempotency_key</code> with a different amount to see <code class="mono">409 IDEMPOTENCY_MISMATCH</code>.
		</p>

		{#if form?.simError}
			<div class="alert alert-error">{form.simError}</div>
		{/if}

		{#if form?.simResult}
			<div
				class="alert"
				class:alert-success={form.simResult.decision === 'approved'}
				class:alert-error={form.simResult.decision === 'denied'}
				class:alert-info={form.simResult.decision === 'pending_human'}
			>
				<strong>
					{form.simResult.status.toUpperCase()} ({form.simResult.reasonCode})
					{form.replayed ? ' • IDEMPOTENT REPLAY' : ''}
				</strong>
				<div style="font-size: 0.82rem; margin-top: 4px;">{form.simResult.reason}</div>
			</div>
		{/if}

		<form method="POST" action="?/simulatePayment">
			<div class="grid-2">
				<div class="field">
					<label for="rail">Connector (rail)</label>
					<select id="rail" name="rail">
						{#each data.connectors as c}
							<option value={c.name}>{c.name} ({c.type})</option>
						{/each}
					</select>
				</div>
				<div class="field">
					<label for="amount">Amount ({data.policy.currency})</label>
					<input id="amount" name="amount" value="25.00" required />
				</div>
			</div>

			<div class="grid-2">
				<div class="field">
					<label for="merchant">Merchant / payee</label>
					<input id="merchant" name="merchant" value="OpenAI API" required />
				</div>
				<div class="field">
					<label for="domain">Domain</label>
					<input id="domain" name="domain" value="api.openai.com" required />
				</div>
			</div>

			<div class="grid-2">
				<div class="field">
					<label for="category">Category</label>
					<input id="category" name="category" value="llm_tokens" />
				</div>
				<div class="field">
					<label for="idempotencyKey">Idempotency Key</label>
					<input
						id="idempotencyKey"
						name="idempotencyKey"
						value={`demo-key-${data.events.length + 1}`}
						required
					/>
				</div>
			</div>

			<input type="hidden" name="currency" value={data.policy.currency} />
			<button type="submit" class="btn btn-primary">Evaluate and record</button>
		</form>
	</div>
</div>

<div class="card">
	<div class="card-head">
		<h2>Recent audit events</h2>
		<a href="/app/approvals" class="btn btn-sm">View all →</a>
	</div>
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th>Rail</th>
					<th>Merchant / domain</th>
					<th>Amount</th>
					<th>Status</th>
					<th>Reason</th>
				</tr>
			</thead>
			<tbody>
				{#each data.events.slice(0, 6) as ev}
					<tr>
						<td class="mono">{ev.rail}</td>
						<td>
							<strong>{ev.merchant}</strong>
							<div class="mono muted" style="font-size: 0.76rem;">{ev.domain}</div>
						</td>
						<td class="mono">{formatMoneyFromCents(ev.amountCents, ev.currency)}</td>
						<td>
							<span
								class="badge"
								class:badge-green={ev.status === 'settled' || ev.status === 'approved_human'}
								class:badge-amber={ev.status === 'pending_human'}
								class:badge-red={ev.status === 'blocked' ||
									ev.status === 'tamper_blocked' ||
									ev.status === 'denied'}
							>
								{ev.status}
							</span>
						</td>
						<td style="font-size: 0.82rem;">{ev.reason}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.page-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		flex-wrap: wrap;
		gap: 14px;
		margin-bottom: 20px;
	}
	.page-head h1 {
		margin: 0 0 4px;
		font-size: 1.55rem;
	}
	.page-head p {
		margin: 0;
	}
	.kpi {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.kpi-label {
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--muted);
	}
	.kpi-val {
		font-size: 1.45rem;
	}
	.bar {
		height: 6px;
		border-radius: 99px;
		background: var(--bg-elevated);
		overflow: hidden;
		margin-top: 6px;
	}
	.bar-fill {
		height: 100%;
		background: linear-gradient(90deg, var(--green), var(--accent));
	}
	.card-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		margin-bottom: 12px;
	}
	.card-head h2 {
		margin: 0;
		font-size: 1.08rem;
	}
	.inline-form {
		display: flex;
		gap: 8px;
	}
	.keys-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 14px;
	}
	.key-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-radius: 9px;
		border: 1px solid var(--border);
		background: var(--bg-elevated);
		font-size: 0.84rem;
	}
</style>
