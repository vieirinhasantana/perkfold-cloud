<script lang="ts">
	import { page } from '$app/state';

	let { data, children } = $props();
	let path = $derived(page.url.pathname);

	const tabs = [
		{ href: '/app', label: 'Home', exact: true },
		{ href: '/app/connectors', label: 'Connectors', exact: false },
		{ href: '/app/policies', label: 'Policy', exact: false },
		{ href: '/app/alerts', label: 'Alerts', exact: false },
		{ href: '/app/approvals', label: 'Activity', exact: false },
		{ href: '/app/settings', label: 'Settings', exact: false }
	];
	const isOn = (t: { href: string; exact: boolean }) =>
		t.exact ? path === t.href : path.startsWith(t.href);
</script>

<header class="bar">
	<div class="inner">
		<a href="/" class="brand"><span class="logo">◆</span> Perkfold</a>
		<nav aria-label="Workspace navigation">
			{#each tabs as t}
				<a href={t.href} class:on={isOn(t)}>
					{t.label}
					{#if t.href === '/app/approvals' && data.pendingCount > 0}
						<span class="count">{data.pendingCount}</span>
					{/if}
				</a>
			{/each}
		</nav>
		<div class="right">
			{#if data.killSwitch}<span class="badge badge-red">Paused</span>{/if}
			<form method="POST" action="/auth/logout">
				<button type="submit" class="btn btn-sm" title={data.user.email}>Sign out</button>
			</form>
		</div>
	</div>
</header>

<main class="wrap">
	{@render children()}
</main>

<style>
	.bar {
		position: sticky;
		top: 0;
		z-index: 20;
		background: rgba(5, 6, 10, 0.88);
		backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--border);
	}
	.inner {
		max-width: 920px;
		margin: 0 auto;
		padding: 0 20px;
		min-height: 58px;
		display: flex;
		align-items: center;
		gap: 18px;
		flex-wrap: wrap;
	}
	.brand {
		font-weight: 800;
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.logo {
		color: var(--accent);
	}
	nav {
		display: flex;
		gap: 4px;
		flex: 1;
		overflow-x: auto;
		scrollbar-width: none;
	}
	nav::-webkit-scrollbar {
		display: none;
	}
	nav a {
		padding: 6px 11px;
		border-radius: 8px;
		font-size: 0.86rem;
		color: var(--muted);
		font-weight: 500;
		white-space: nowrap;
	}
	nav a:hover {
		color: var(--text);
	}
	nav a.on {
		color: var(--text);
		background: var(--panel-2);
	}
	.count {
		margin-left: 4px;
		padding: 1px 6px;
		border-radius: 999px;
		background: var(--amber);
		color: #1a1200;
		font-size: 0.7rem;
		font-weight: 800;
	}
	.right {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-left: auto;
	}
	.wrap {
		max-width: 920px;
		margin: 0 auto;
		padding: 28px 20px 80px;
	}
	@media (max-width: 720px) {
		.inner {
			padding: 10px 16px;
			gap: 10px;
		}
		nav {
			order: 3;
			flex-basis: 100%;
			padding-bottom: 2px;
		}
	}
</style>
