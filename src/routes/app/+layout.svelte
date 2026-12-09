<script lang="ts">
	import { page } from '$app/stores';

	let { data, children } = $props();

	let pathname = $derived($page.url.pathname);
</script>

<div class="console-shell">
	<aside class="sidebar">
		<a href="/" class="side-brand">
			<span class="mark">◆</span>
			<span>
				<strong>Perkfold</strong>
				<small class="mono">{data.workspace.slug}</small>
			</span>
		</a>

		<nav class="side-nav">
			<a href="/app" class:active={pathname === '/app'}>Overview</a>
			<a href="/app/connectors" class:active={pathname.startsWith('/app/connectors')}>
				Connectors
			</a>
			<a href="/app/policies" class:active={pathname.startsWith('/app/policies')}>
				Spend policies
			</a>
			<a href="/app/approvals" class:active={pathname.startsWith('/app/approvals')}>
				<span>Approvals & audit</span>
				{#if data.pendingCount > 0}
					<span class="badge badge-amber">{data.pendingCount}</span>
				{/if}
			</a>
		</nav>

		<div class="side-foot">
			<div class="status-box">
				<span class="badge" class:badge-red={data.killSwitch} class:badge-green={!data.killSwitch}>
					{data.killSwitch ? 'KILL SWITCH ON' : 'Protection on'}
				</span>
			</div>

			<div class="user-card">
				<div class="user-info">
					<strong>{data.user.name}</strong>
					<small class="muted">{data.user.email}</small>
				</div>
				<form method="POST" action="/auth/logout">
					<button type="submit" class="btn btn-sm" style="width: 100%; margin-top: 8px;">
						Sign out
					</button>
				</form>
			</div>
		</div>
	</aside>

	<main class="console-main">
		{@render children()}
	</main>
</div>

<style>
	.console-shell {
		min-height: 100vh;
		display: grid;
		grid-template-columns: 260px 1fr;
	}
	.sidebar {
		background: var(--bg-elevated);
		border-right: 1px solid var(--border);
		padding: 20px 16px;
		display: flex;
		flex-direction: column;
		gap: 22px;
	}
	.side-brand {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.mark {
		width: 32px;
		height: 32px;
		border-radius: 8px;
		display: grid;
		place-items: center;
		font-weight: 800;
		font-size: 0.82rem;
		background: linear-gradient(135deg, var(--accent), var(--accent-2));
	}
	.side-brand strong {
		display: block;
		font-size: 0.95rem;
	}
	.side-brand small {
		display: block;
		font-size: 0.72rem;
		color: var(--muted);
	}
	.side-nav {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.side-nav a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 9px 12px;
		border-radius: 9px;
		font-size: 0.88rem;
		font-weight: 500;
		color: var(--muted);
		border: 1px solid transparent;
	}
	.side-nav a:hover {
		color: var(--text);
		background: rgba(255, 255, 255, 0.03);
	}
	.side-nav a.active {
		color: var(--text);
		background: var(--panel);
		border-color: var(--border);
		font-weight: 600;
	}
	.side-foot {
		margin-top: auto;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.user-card {
		padding: 12px;
		border-radius: 10px;
		border: 1px solid var(--border);
		background: var(--panel);
	}
	.user-info strong {
		display: block;
		font-size: 0.86rem;
	}
	.user-info small {
		display: block;
		font-size: 0.75rem;
		word-break: break-all;
	}
	.console-main {
		padding: 28px 32px 60px;
		max-width: 1120px;
	}
	@media (max-width: 860px) {
		.console-shell {
			grid-template-columns: 1fr;
		}
		.sidebar {
			border-right: none;
			border-bottom: 1px solid var(--border);
		}
		.console-main {
			padding: 20px 16px 40px;
		}
	}
</style>
