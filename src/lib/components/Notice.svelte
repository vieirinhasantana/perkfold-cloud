<script lang="ts">
	interface Props {
		kind?: 'success' | 'error' | 'warning' | 'info';
		message: string;
	}

	let { kind = 'success', message }: Props = $props();
	let dismissed = $state(false);

	$effect(() => {
		// Reset dismissed state whenever a new message arrives.
		if (message) dismissed = false;
	});

	const icon = $derived(
		kind === 'error' ? '✕' : kind === 'warning' ? '!' : kind === 'info' ? 'i' : '✓'
	);
</script>

{#if !dismissed && message}
	<div
		class="alert notice"
		class:alert-success={kind === 'success'}
		class:alert-error={kind === 'error'}
		class:alert-warning={kind === 'warning'}
		class:alert-info={kind === 'info'}
		role={kind === 'error' ? 'alert' : 'status'}
	>
		<span class="notice-icon">{icon}</span>
		<span class="notice-text">{message}</span>
		<button
			type="button"
			class="notice-close"
			aria-label="Dismiss alert"
			onclick={() => (dismissed = true)}
		>
			×
		</button>
	</div>
{/if}

<style>
	.notice {
		justify-content: space-between;
		align-items: center;
	}
	.notice-icon {
		width: 20px;
		height: 20px;
		flex: none;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-size: 0.72rem;
		font-weight: 800;
		background: rgba(255, 255, 255, 0.12);
	}
	.notice-text {
		flex: 1;
		line-height: 1.45;
	}
	.notice-close {
		background: transparent;
		border: none;
		color: inherit;
		font-size: 1.1rem;
		line-height: 1;
		cursor: pointer;
		opacity: 0.7;
		padding: 2px 4px;
	}
	.notice-close:hover {
		opacity: 1;
	}
</style>
