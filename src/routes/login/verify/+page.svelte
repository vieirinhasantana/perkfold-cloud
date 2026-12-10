<script lang="ts">
	let { data, form } = $props();

	const codeError = $derived(form?.errors?.code ?? null);
	const formError = $derived(form?.errors?.form ?? null);
</script>

<div class="auth-wrap">
	<div class="auth-card card">
		<a href="/" class="auth-brand">
			<span class="mark"></span>
			<strong>Perkfold</strong>
		</a>

		<h1>Verify it's you</h1>
		<p class="muted">
			We sent a 6-digit verification code to <strong>{data.email}</strong>. Enter it below to finish
			signing in.
		</p>

		{#if !data.delivered}
			<div class="alert alert-warn">
				Email delivery is not configured in this environment, so the code was printed to the
				server console (development mode).
			</div>
		{/if}

		{#if form?.resent}
			<div class="alert alert-ok">A new code was sent.</div>
		{/if}

		{#if formError || codeError}
			<div class="alert alert-error">{formError || codeError}</div>
		{/if}

		<form method="POST" action="?/verify">
			<input type="hidden" name="next" value={data.next} />
			<div class="field">
				<label for="code">Verification code</label>
				<input
					id="code"
					name="code"
					type="text"
					inputmode="numeric"
					autocomplete="one-time-code"
					maxlength="6"
					pattern="[0-9]{6}"
					required
					placeholder="123456"
					class="code-input"
					autofocus
				/>
			</div>
			<button type="submit" class="btn btn-primary full">Verify and sign in</button>
		</form>

		<form method="POST" action="?/resend" class="resend" style="margin-top: 10px;">
			<input type="hidden" name="next" value={data.next} />
			<button type="submit" class="btn full">Resend code</button>
		</form>

		<p class="auth-foot muted">
			Wrong account? <a href="/login">Back to sign in</a>
		</p>
	</div>
</div>

<style>
	.auth-wrap {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 24px;
	}
	.auth-card {
		width: 100%;
		max-width: 450px;
	}
	.auth-brand {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 16px;
	}
	.mark {
		width: 28px;
		height: 28px;
		border-radius: 7px;
		flex-shrink: 0;
		background: url('/logo_white.png') center/contain no-repeat;
	}
	h1 {
		margin: 0 0 6px;
		font-size: 1.45rem;
	}
	.code-input {
		letter-spacing: 0.5em;
		font-size: 1.4rem;
		text-align: center;
		font-family: var(--mono, monospace);
	}
	.full {
		width: 100%;
	}
	.alert-warn {
		background: rgba(255, 196, 0, 0.12);
		border: 1px solid rgba(255, 196, 0, 0.4);
		color: #ffd97a;
	}
	.alert-ok {
		background: rgba(0, 200, 120, 0.12);
		border: 1px solid rgba(0, 200, 120, 0.4);
		color: #6ff0b8;
	}
	.auth-foot {
		margin: 16px 0 0;
		text-align: center;
		font-size: 0.86rem;
	}
	.auth-foot a {
		color: var(--accent);
		font-weight: 600;
	}
</style>
