<script lang="ts">
	import Notice from '#lib/components/Notice.svelte';
	import { formatMoneyFromCents } from '#lib/domain/money.ts';

	let { data, form } = $props();
</script>

<div class="head">
	<div>
		<h1>Activity & approvals</h1>
		<p class="muted small">
			Review pending human approvals and inspect every deterministic policy verdict.
		</p>
	</div>
	<a href="/api/export/audit" class="btn btn-sm">Export CSV</a>
</div>

{#if form?.notice}
	<Notice kind={form.notice.kind} message={form.notice.message} />
{/if}

<section class="block">
	<h2>Awaiting review ({data.pending.length})</h2>
	{#if data.pending.length === 0}
		<div class="card muted small">All caught up — no pending approvals.</div>
	{:else}
		<div class="stack">
			{#each data.pending as item}
				<div class="card pending-row">
					<div class="minw">
						<div class="row-top">
							<span class="badge badge-amber">Pending</span>
							<strong class="mono">{formatMoneyFromCents(item.amountCents, item.currency)}</strong>
							<span>to <strong>{item.merchant}</strong></span>
						</div>
						<div class="muted small mono">{item.domain} · {item.rail}</div>
						<div class="muted small" style="margin-top: 4px;">{item.reason}</div>
					</div>

					<div class="actions">
						<form method="POST" action="?/decide">
							<input type="hidden" name="eventId" value={item.id} />
							<input type="hidden" name="merchant" value={item.merchant} />
							<input type="hidden" name="decision" value="approve" />
							<button type="submit" class="btn btn-sm btn-green">Approve</button>
						</form>
						<form method="POST" action="?/decide">
							<input type="hidden" name="eventId" value={item.id} />
							<input type="hidden" name="merchant" value={item.merchant} />
							<input type="hidden" name="decision" value="deny" />
							<button type="submit" class="btn btn-sm btn-red">Deny</button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</section>

<section class="block">
	<h2>Decision history ({data.events.length})</h2>
	<div class="card list">
		{#each data.events as ev}
			<div class="ev-row">
				<div class="ev-main">
					<div class="row-top">
						<strong>{ev.merchant}</strong>
						<span class="mono muted small">{ev.domain}</span>
						<span class="badge badge-blue">{ev.rail}</span>
					</div>
					<div class="muted small">{ev.reason}</div>
					<div class="muted small mono">
						{ev.createdAt.slice(0, 19).replace('T', ' ')} UTC · key={ev.idempotencyKey}
					</div>
				</div>
				<div class="ev-end">
					<strong class="mono">{formatMoneyFromCents(ev.amountCents, ev.currency)}</strong>
					<span
						class="badge"
						class:badge-green={ev.status === 'settled' || ev.status === 'approved_human'}
						class:badge-amber={ev.status === 'pending_human'}
						class:badge-red={ev.status === 'blocked' ||
							ev.status === 'tamper_blocked' ||
							ev.status === 'denied'}
					>
						{ev.status.replace('_', ' ')}
					</span>
				</div>
			</div>
		{/each}
	</div>
</section>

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
	.pending-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
		padding: 15px 18px;
		border-color: rgba(251, 191, 36, 0.35);
	}
	.minw {
		min-width: 0;
		flex: 1;
	}
	.row-top {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.actions {
		display: flex;
		gap: 8px;
	}
	.list {
		padding: 0;
	}
	.ev-row {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 14px;
		flex-wrap: wrap;
		padding: 14px 18px;
		border-bottom: 1px solid var(--border);
	}
	.ev-row:last-child {
		border-bottom: none;
	}
	.ev-main {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
		flex: 1;
	}
	.ev-end {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-shrink: 0;
	}
	.small {
		font-size: 0.8rem;
	}
</style>
