<script lang="ts">
	let { data, form } = $props();
</script>

<div class="auth-wrap">
	<div class="auth-card card">
		<a href="/" class="auth-brand">
			<span class="mark">◆</span>
			<strong>Perkfold</strong>
		</a>

		<h1>Create your workspace</h1>
		<p class="muted">
			Start free with deterministic policy, an encrypted vault and a ready MCP endpoint.
		</p>

		{#if form?.error}
			<div class="alert alert-error">{form.error}</div>
		{/if}

		<div class="oauth-grid">
			<a href="/auth/oauth/google" class="btn oauth-btn">
				<span>G</span>
				<span>Sign up with Google</span>
				<small class="badge" class:badge-green={data.oauthProviders.google}>
					{data.oauthProviders.google ? 'Active' : 'Set in .env'}
				</small>
			</a>
			<a href="/auth/oauth/facebook" class="btn oauth-btn">
				<span>f</span>
				<span>Sign up with Facebook</span>
				<small class="badge" class:badge-green={data.oauthProviders.facebook}>
					{data.oauthProviders.facebook ? 'Active' : 'Set in .env'}
				</small>
			</a>
			<a href="/auth/oauth/github" class="btn oauth-btn">
				<span>GH</span>
				<span>Sign up with GitHub</span>
				<small class="badge" class:badge-green={data.oauthProviders.github}>
					{data.oauthProviders.github ? 'Active' : 'Set in .env'}
				</small>
			</a>
		</div>

		<div class="divider"><span>or with email</span></div>

		<form method="POST">
			<div class="field">
				<label for="name">Full name</label>
				<input
					id="name"
					name="name"
					type="text"
					required
					value={form?.name ?? ''}
					placeholder="Jane Doe"
				/>
			</div>
			<div class="field">
				<label for="email">Work email</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
					placeholder="you@company.com"
				/>
			</div>
			<div class="field">
				<label for="password">Password (min. 8 characters)</label>
				<input
					id="password"
					name="password"
					type="password"
					required
					minlength="8"
					autocomplete="new-password"
					placeholder="••••••••"
				/>
			</div>
			<button type="submit" class="btn btn-primary full">Create account →</button>
		</form>

		<p class="auth-foot muted">
			Already have an account? <a href="/login">Sign in →</a>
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
		display: grid;
		place-items: center;
		font-weight: 800;
		font-size: 0.78rem;
		background: linear-gradient(135deg, var(--accent), var(--accent-2));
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
