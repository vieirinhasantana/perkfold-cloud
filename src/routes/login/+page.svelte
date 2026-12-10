<script lang="ts">
	let { data, form } = $props();

	const fieldErrors = $derived((form?.errors ?? {}) as Record<string, string>);

	const providerErrorText = $derived.by(() => {
		if (data.errorParam === 'provider_not_configured') {
			return `OAuth for "${data.providerParam || 'this provider'}" is not configured in .env yet. Add its CLIENT_ID and CLIENT_SECRET, or use email and password or the demo sandbox.`;
		}
		if (data.errorParam === 'oauth_state_mismatch') {
			return 'CSRF validation failed (invalid or expired OAuth state). Please try again.';
		}
		if (data.errorParam === 'oauth_failed') {
			return 'OAuth sign-in failed. Check your CLIENT_ID, CLIENT_SECRET and redirect URI.';
		}
		if (data.errorParam === 'otp_expired') {
			return 'Your verification code expired. Please sign in again to receive a new one.';
		}
		if (data.errorParam === 'otp_locked') {
			return 'Too many incorrect attempts. Please sign in again to receive a new code.';
		}
		return null;
	});
</script>

<div class="auth-wrap">
	<div class="auth-card card">
		<a href="/" class="auth-brand">
			<span class="mark"></span>
			<strong>Perkfold</strong>
		</a>

		<h1>Sign in to Perkfold</h1>
		<p class="muted">
			Manage your connectors, spend limits and approvals.
		</p>

		{#if form?.error || providerErrorText}
			<div class="alert alert-error">{form?.error || providerErrorText}</div>
		{/if}

		<div class="oauth-grid">
			<a href="/auth/oauth/google" class="btn oauth-btn">
				<span>G</span>
				<span>Continue with Google</span>
				<small class="badge" class:badge-green={data.oauthProviders.google}>
					{data.oauthProviders.google ? 'Active' : 'Set in .env'}
				</small>
			</a>

			<a href="/auth/oauth/github" class="btn oauth-btn">
				<span>GH</span>
				<span>Continue with GitHub</span>
				<small class="badge" class:badge-green={data.oauthProviders.github}>
					{data.oauthProviders.github ? 'Active' : 'Set in .env'}
				</small>
			</a>
		</div>

		<div class="divider"><span>or with email</span></div>

		<form method="POST" action="?/login">
			<input type="hidden" name="next" value={data.next} />
			<div class="field">
				<label for="email">Email</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
					placeholder="you@company.com"
					class:invalid={Boolean(fieldErrors.email)}
					aria-invalid={Boolean(fieldErrors.email)}
				/>
				{#if fieldErrors.email}<small class="field-error">{fieldErrors.email}</small>{/if}
			</div>
			<div class="field">
				<label for="password">Password</label>
				<input
					id="password"
					name="password"
					type="password"
					required
					autocomplete="current-password"
					placeholder="••••••••"
					class:invalid={Boolean(fieldErrors.password)}
					aria-invalid={Boolean(fieldErrors.password)}
				/>
				{#if fieldErrors.password}<small class="field-error">{fieldErrors.password}</small>{/if}
			</div>
			<button type="submit" class="btn btn-primary full">Sign in</button>
		</form>

		{#if data.allowDemoLogin}
			<form method="POST" action="?/demo" style="margin-top: 10px;">
				<button type="submit" class="btn full">Try the demo sandbox</button>
			</form>
		{/if}

		<p class="auth-foot muted">
			No account yet? <a href="/register">Create a free workspace →</a>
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
	.oauth-grid {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 16px;
	}
	.oauth-btn {
		justify-content: space-between;
		width: 100%;
	}
	.divider {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 18px 0;
		color: var(--muted);
		font-size: 0.78rem;
	}
	.divider::before,
	.divider::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--border);
	}
	.full {
		width: 100%;
	}
	.field-error {
		display: block;
		margin-top: 4px;
		color: #ff8a8a;
		font-size: 0.78rem;
	}
	:global(input.invalid) {
		border-color: #ff6b6b !important;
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
