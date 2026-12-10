<script lang="ts">
	import { page } from '$app/stores';

	let { data, children } = $props();
	let path = $derived($page.url.pathname);

	const tabs = [
		{ href: '/app', label: 'Home', exact: true },
		{ href: '/app/connectors', label: 'Connectors', exact: false },
		{ href: '/app/policies', label: 'Policy', exact: false },
		{ href: '/app/approvals', label: 'Activity', exact: false }
	];
	const isOn = (t: { href: string; exact: boolean }) =>
		t.exact ? path === t.href : path.startsWith(t.href);
</script>

<header class="bar">
	<div class="inner">
		<a href="/" class="brand"><span>◆</span> Perkfold</a>
		<nav>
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
		background: rgba(5, 6, 10, 0.85);
		backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--border);
	}
	.inner {
		max-width: 880px;
		margin: 0 auto;
		padding: 0 20px;
		height: 56px;
		display: flex;
		align-items: center;
		gap: 24px;
	}
	.brand {
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	.brand span {
		color: var(--accent);
	}
	nav {
		display: flex;
		gap: 4px;
		flex: 1;
	}
	nav a {
		padding: 6px 12px;
		border-radius: 8px;
		font-size: 0.88rem;
		color: var(--muted);
		font-weight: 500;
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
		padding: 1px 7px;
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
	}
	.wrap {
		max-width: 880px;
		margin: 0 auto;
		padding: 28px 20px 80px;
	}
	@media (max-width: 640px) {
		.inner {
			gap: 10px;
		}
		nav a {
			padding: 6px 8px;
			font-size: 0.8rem;
		}
	}
</style>
