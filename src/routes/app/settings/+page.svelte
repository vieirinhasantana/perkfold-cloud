<script lang="ts">
	let { data, form } = $props();

	const profileErrors = $derived((form?.profileErrors ?? {}) as Record<string, string>);
	const passwordErrors = $derived((form?.passwordErrors ?? {}) as Record<string, string>);

	const providerLabel: Record<string, string> = { google: 'Google', github: 'GitHub' };

	function fmt(iso: string): string {
		try {
			return new Date(iso).toLocaleString();
		} catch {
			return iso;
		}
	}
</script>

<div class="top">
	<div>
		<h1>Account & security</h1>
		<p class="muted small">Manage your profile, password, two-factor verification and active sessions.</p>
	</div>
</div>

{#if form?.profileSaved}
	<div class="alert alert-ok">Profile updated.</div>
{/if}
{#if form?.passwordSaved}
	<div class="alert alert-ok">Password updated.</div>
{/if}
{#if form?.sessionRevoked}
	<div class="alert alert-ok">Session revoked.</div>
{/if}
{#if typeof form?.othersRevoked === 'number'}
	<div class="alert alert-ok">{form.othersRevoked} other session(s) signed out.</div>
{/if}
{#if form?.sessionError}
	<div class="alert alert-error">{form.sessionError}</div>
{/if}

<section class="block">
	<h2>Profile</h2>
	<div class="card grid">
		<form method="POST" action="?/updateProfile" class="col">
			<div class="field">
				<label for="name">Display name</label>
				<input
					id="name"
					name="name"
					type="text"
					required
					value={data.profile.name}
					class:invalid={Boolean(profileErrors.name)}
					aria-invalid={Boolean(profileErrors.name)}
				/>
				{#if profileErrors.name}<small class="field-error">{profileErrors.name}</small>{/if}
			</div>
			<div class="field">
				<label for="email">Email</label>
				<input id="email" type="email" value={data.profile.email} disabled />
				<small class="muted">Your email is your sign-in identity and cannot be changed here.</small>
			</div>
			<button type="submit" class="btn btn-primary">Save profile</button>
		</form>
		<div class="col">
			<div class="field">
				<label>Linked sign-in providers</label>
				<div class="providers">
					<span class="badge badge-green">Email &amp; password{data.hasPassword ? '' : ' (not set)'}</span>
					{#each data.linkedProviders as provider}
						<span class="badge">{providerLabel[provider] ?? provider}</span>
					{/each}
					{#if data.linkedProviders.length === 0}
						<span class="muted small">No OAuth provider linked yet.</span>
					{/if}
				</div>
			</div>
		</div>
	</div>
</section>

<section class="block">
	<h2>{data.hasPassword ? 'Password' : 'Set a password'}</h2>
	<div class="card">
		<form method="POST" action="?/changePassword">
			{#if data.hasPassword}
				<div class="field">
					<label for="currentPassword">Current password</label>
					<input
						id="currentPassword"
						name="currentPassword"
						type="password"
						autocomplete="current-password"
						class:invalid={Boolean(passwordErrors.currentPassword)}
						aria-invalid={Boolean(passwordErrors.currentPassword)}
					/>
					{#if passwordErrors.currentPassword}<small class="field-error">{passwordErrors.currentPassword}</small>{/if}
				</div>
			{/if}
			<div class="field">
				<label for="newPassword">New password (min. 8 characters, letter + number)</label>
				<input
					id="newPassword"
					name="newPassword"
					type="password"
					required
					minlength="8"
					autocomplete="new-password"
					class:invalid={Boolean(passwordErrors.newPassword)}
					aria-invalid={Boolean(passwordErrors.newPassword)}
				/>
				{#if passwordErrors.newPassword}<small class="field-error">{passwordErrors.newPassword}</small>{/if}
			</div>
			<div class="field">
				<label for="confirmPassword">Confirm new password</label>
				<input
					id="confirmPassword"
					name="confirmPassword"
					type="password"
					required
					minlength="8"
					autocomplete="new-password"
					class:invalid={Boolean(passwordErrors.confirmPassword)}
					aria-invalid={Boolean(passwordErrors.confirmPassword)}
				/>
				{#if passwordErrors.confirmPassword}<small class="field-error">{passwordErrors.confirmPassword}</small>{/if}
			</div>
			<button type="submit" class="btn btn-primary">
				{data.hasPassword ? 'Update password' : 'Set password'}
			</button>
		</form>
	</div>
</section>

<section class="block">
	<h2>Two-factor verification</h2>
	<div class="card">
		<div class="row-between">
			<div>
				<strong>Email OTP on every sign-in</strong>
				<p class="muted small">
					Each time you sign in (password or OAuth) we email a 6-digit code to
					<strong>{data.profile.email}</strong>. Codes expire after 10 minutes.
				</p>
			</div>
			<span class="badge badge-green">Always on</span>
		</div>
	</div>
</section>

<section class="block">
	<h2>Active sessions</h2>
	<p class="muted small">Devices currently signed in to your account.</p>
	<div class="sessions">
		{#each data.sessions as session}
			<div class="card row-between session">
				<div>
					<strong>{session.isCurrent ? 'This device' : 'Another device'}</strong>
					{#if session.isCurrent}<span class="badge badge-blue">Current</span>{/if}
					<div class="muted small">Signed in {fmt(session.createdAt)}</div>
					<div class="muted small">Expires {fmt(session.expiresAt)}</div>
				</div>
				{#if !session.isCurrent}
					<form method="POST" action="?/revokeSession">
						<input type="hidden" name="sessionId" value={session.id} />
						<button type="submit" class="btn btn-sm btn-red">Sign out</button>
					</form>
				{/if}
			</div>
		{/each}
	</div>
	{#if data.sessions.length > 1}
		<form method="POST" action="?/revokeOthers" style="margin-top: 12px;">
			<button type="submit" class="btn btn-sm">Sign out all other devices</button>
		</form>
	{/if}
</section>

<style>
	.top {
		margin-bottom: 8px;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24px;
	}
	@media (max-width: 720px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.row-between {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 16px;
	}
	.providers {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.sessions {
		display: flex;
		flex-direction: column;
		gap: 10px;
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
</style>
