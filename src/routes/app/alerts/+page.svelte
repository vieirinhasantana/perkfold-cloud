<script lang="ts">
	import Notice from '#lib/components/Notice.svelte';

	let { data, form } = $props();

	const EVENT_LABELS: Record<string, string> = {
		'payment.blocked': 'Blocked payment',
		'payment.pending_approval': 'Pending human approval',
		'payment.tamper_blocked': 'Idempotency tamper (409)',
		'kill_switch.changed': 'Kill switch toggled'
	};
</script>

<div class="head">
	<div>
		<h1>Alert webhooks</h1>
		<p class="muted small">
			Receive real-time HTTPS notifications (Slack, Discord, PagerDuty or your backend) whenever an
			agent payment is blocked, queued for approval, or paused.
		</p>
	</div>
</div>

{#if form?.notice}
	<Notice kind={form.notice.kind} message={form.notice.message} />
{/if}

<section class="block">
	<h2>Configured hooks ({data.webhooks.length})</h2>
	{#if data.webhooks.length === 0}
		<div class="card muted small">
			No alert webhooks configured yet. Add one below to get notified immediately when something
			happens.
		</div>
	{:else}
		<div class="stack">
			{#each data.webhooks as wh}
				<div class="card hook-card">
					<div class="hook-info">
						<div class="hook-title">
							<strong>{wh.label}</strong>
							<span class="badge" class:badge-green={wh.enabled} class:badge-red={!wh.enabled}>
								{wh.enabled ? 'Active' : 'Paused'}
							</span>
							{#if wh.maskedSecret}
								<span class="badge badge-blue">HMAC-SHA256</span>
							{/if}
						</div>
						<div class="mono muted small break">{wh.url}</div>
						<div class="event-chips">
							{#each wh.events as ev}
								<span class="badge">{EVENT_LABELS[ev] ?? ev}</span>
							{/each}
						</div>
						{#if wh.lastTriggeredAt}
							<div class="small muted">
								Last delivery:
								{#if wh.lastError}
									<span class="err-text">Failed ({wh.lastError})</span>
								{:else}
									<span class="ok-text">HTTP {wh.lastStatusCode}</span>
								{/if}
								· {wh.lastTriggeredAt.slice(0, 19).replace('T', ' ')} UTC
							</div>
						{/if}
					</div>

					<div class="hook-actions">
						<form method="POST" action="?/testWebhook">
							<input type="hidden" name="webhookId" value={wh.id} />
							<button type="submit" class="btn btn-sm">Send test</button>
						</form>
						<form method="POST" action="?/toggleWebhook">
							<input type="hidden" name="webhookId" value={wh.id} />
							<input type="hidden" name="label" value={wh.label} />
							<button type="submit" class="btn btn-sm">{wh.enabled ? 'Pause' : 'Enable'}</button>
						</form>
						<form method="POST" action="?/deleteWebhook">
							<input type="hidden" name="webhookId" value={wh.id} />
							<input type="hidden" name="label" value={wh.label} />
							<button type="submit" class="btn btn-sm btn-red">Remove</button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</section>

<section class="block">
	<h2>Add alert webhook</h2>
	<div class="card">
		<form method="POST" action="?/addWebhook">
			<div class="grid-2">
				<div class="field">
					<label for="label">Name</label>
					<input id="label" name="label" required placeholder="Slack #finance-alerts" />
				</div>
				<div class="field">
					<label for="url">HTTPS endpoint URL</label>
					<input
						id="url"
						name="url"
						type="url"
						required
						placeholder="https://hooks.slack.com/services/..."
					/>
				</div>
			</div>

			<div class="field">
				<label>Trigger on events</label>
				<div class="checks">
					<label class="check">
						<input type="checkbox" name="events" value="payment.blocked" checked />
						<span>Blocked payment (policy violation)</span>
					</label>
					<label class="check">
						<input type="checkbox" name="events" value="payment.pending_approval" checked />
						<span>Pending human approval</span>
					</label>
					<label class="check">
						<input type="checkbox" name="events" value="payment.tamper_blocked" checked />
						<span>Idempotency payload tampering (409)</span>
					</label>
					<label class="check">
						<input type="checkbox" name="events" value="kill_switch.changed" checked />
						<span>Kill switch toggled</span>
					</label>
				</div>
			</div>

			<div class="field">
				<label for="rawSecret">
					Optional signing secret (sent via <code class="mono">X-Perkfold-Signature</code>)
				</label>
				<input
					id="rawSecret"
					name="rawSecret"
					type="password"
					autocomplete="off"
					placeholder="whsec_... (stored encrypted with AES-256-GCM)"
				/>
			</div>

			<button type="submit" class="btn btn-primary">Save alert webhook</button>
		</form>
	</div>
</section>

<style>
	.head {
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
	.hook-card {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 14px;
		flex-wrap: wrap;
		padding: 16px 18px;
	}
	.hook-info {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		flex: 1;
	}
	.hook-title {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.event-chips {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}
	.hook-actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	.break {
		word-break: break-all;
	}
	.small {
		font-size: 0.8rem;
	}
	.ok-text {
		color: var(--green);
		font-weight: 600;
	}
	.err-text {
		color: var(--red);
		font-weight: 600;
	}
	.checks {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 0.85rem;
		color: var(--text);
		cursor: pointer;
	}
	.check input {
		width: auto;
	}
	@media (max-width: 640px) {
		.checks {
			grid-template-columns: 1fr;
		}
	}
</style>
