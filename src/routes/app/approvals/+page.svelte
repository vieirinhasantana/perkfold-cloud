<script lang="ts">
	import { formatMoneyFromCents } from '$lib/domain/money.ts';

	let { data } = $props();
</script>

<div class="head">
	<div>
		<h1>Approvals & audit trail</h1>
		<p class="muted">
			Transactions above the auto limit are held in an atomic reservation until a human reviews them.
		</p>
	</div>
	<a href="/api/export/audit" class="btn btn-sm">Export audit CSV</a>
</div>

<div class="card" style="margin-bottom: 18px;">
	<h2 style="margin-top: 0;">Awaiting review ({data.pending.length})</h2>
	{#if data.pending.length === 0}
		<p class="muted" style="margin: 0;">No pending approvals.</p>
	{:else}
		<div class="pending-list">
			{#each data.pending as item}
				<div class="pending-row">
					<div>
						<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
							<span class="badge badge-amber">PENDING</span>
							<strong class="mono">{formatMoneyFromCents(item.amountCents, item.currency)}</strong>
							<span>to <strong>{item.merchant}</strong></span>
							<span class="mono muted">({item.domain})</span>
						</div>
						<p class="muted" style="margin: 6px 0 0; font-size: 0.83rem;">{item.reason}</p>
					</div>

					<div style="display: flex; gap: 8px;">
						<form method="POST" action="?/decide">
							<input type="hidden" name="eventId" value={item.id} />
							<input type="hidden" name="decision" value="approve" />
							<button type="submit" class="btn btn-sm btn-green">Approve</button>
						</form>
						<form method="POST" action="?/decide">
							<input type="hidden" name="eventId" value={item.id} />
							<input type="hidden" name="decision" value="deny" />
							<button type="submit" class="btn btn-sm btn-red">Deny</button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<div class="card table-wrap">
	<h2 style="margin-top: 0;">Decision history</h2>
	<table>
		<thead>
			<tr>
				<th>Time (UTC)</th>
				<th>Rail</th>
				<th>Merchant / domain</th>
				<th>Amount</th>
				<th>Idempotency / hash</th>
				<th>Status</th>
				<th>Reason</th>
			</tr>
		</thead>
		<tbody>
			{#each data.events as ev}
				<tr>
					<td class="mono muted" style="font-size: 0.76rem;">
						{ev.createdAt.slice(0, 19).replace('T', ' ')}
					</td>
					<td class="mono">{ev.rail}</td>
					<td>
						<strong>{ev.merchant}</strong>
						<div class="mono muted" style="font-size: 0.75rem;">{ev.domain}</div>
					</td>
					<td class="mono">{formatMoneyFromCents(ev.amountCents, ev.currency)}</td>
					<td>
						<div class="mono" style="font-size: 0.76rem;">{ev.idempotencyKey}</div>
						<small class="mono muted">{ev.payloadHash.slice(0, 12)}...</small>
					</td>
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
	.pending-list {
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
		padding: 12px;
		border-radius: 10px;
		border: 1px solid rgba(245, 158, 11, 0.35);
		background: var(--bg-elevated);
	}
</style>
