<script lang="ts">
	import { ATTACK_SCENARIOS, COPY } from "#lib/domain/i18n.ts";

	let { data } = $props();

	let selectedId = $state<string>(ATTACK_SCENARIOS[0].id);
	let active = $derived(
		ATTACK_SCENARIOS.find((s) => s.id === selectedId) ??
			ATTACK_SCENARIOS[0],
	);

	const mcpSnippet = `{
  "mcpServers": {
    "perkfold": {
      "url": "https://cloud.perkfold.dev/mcp/acme",
      "headers": { "Authorization": "Bearer pf_mcp_..." }
    }
  }
}`;
</script>

<svelte:head>
	<title>Perkfold: Spend control for AI agents</title>
	<meta
		name="description"
		content="Hard spend limits, human approvals and audit trails for AI agents, enforced in code outside the model."
	/>
</svelte:head>

<div class="announce">
	<span class="dot"></span>
	{COPY.announcement}
	<a href="#why">Read more →</a>
</div>

<header class="nav">
	<div class="container nav-inner">
		<a href="/" class="brand">
			<span class="logo"></span>
			<strong>Perkfold</strong>
		</a>
		<nav class="links">
			<a href="#why">Why now</a>
			<a href="#demo">Demo</a>
			<a href="#platform">Platform</a>
			<a href="#pricing">Pricing</a>
		</nav>
		<div class="actions">
			{#if data.user}
				<a href="/app" class="btn btn-primary btn-sm">Open console →</a>
			{:else}
				<a href="/login" class="btn btn-sm">Sign in</a>
				<a href="/register" class="btn btn-primary btn-sm">
					Start free
				</a>
			{/if}
		</div>
	</div>
</header>

<main>
	<section class="hero">
		<div class="glow"></div>
		<div class="container hero-inner">
			<span class="pill">{COPY.hero.eyebrow}</span>
			<h1>
				{COPY.hero.title}<br />
				<span class="grad">{COPY.hero.titleAccent}</span>
			</h1>
			<p class="sub">{COPY.hero.subtitle}</p>
			<div class="ctas">
				<a
					href={data.user ? "/app" : "/register"}
					class="btn btn-primary"
				>
					{COPY.hero.ctaPrimary} →
				</a>
				<a href="https://github.com" class="btn">
					{COPY.hero.ctaSecondary}
				</a>
			</div>
			<p class="fine">{COPY.hero.fine}</p>

			<div class="window">
				<div class="window-bar">
					<span class="tl r"></span><span class="tl y"></span><span
						class="tl g"
					></span>
					<span class="mono muted title">
						policy engine · live verdicts
					</span>
				</div>
				<div class="window-body">
					{#each ATTACK_SCENARIOS as sc}
						<div class="line">
							<span class="mono amt">{sc.amount}</span>
							<span class="who">{sc.badge}</span>
							<span
								class="badge"
								class:badge-red={sc.verdict === "blocked"}
								class:badge-amber={sc.verdict ===
									"pending_human"}
								class:badge-green={sc.verdict === "approved"}
							>
								{sc.verdictLabel}
							</span>
							<span class="mono rule">{sc.ruleCode}</span>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</section>

	<section class="strip container">
		<span class="muted">Works with the rails you already use</span>
		<div class="logos">
			{#each COPY.proof as name}
				<span>{name}</span>
			{/each}
		</div>
	</section>

	<section id="why" class="section container">
		<div class="head">
			<span class="eyebrow">{COPY.why.eyebrow}</span>
			<h2>{COPY.why.title}</h2>
			<p>{COPY.why.subtitle}</p>
		</div>
		<div class="card table-wrap">
			<table>
				<thead>
					<tr>
						{#each COPY.why.cols as c}<th>{c}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each COPY.why.rows as row}
						<tr>
							<td><strong>{row.clause}</strong></td>
							<td class="bad">✕ {row.without}</td>
							<td class="good">✓ {row.with}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section id="demo" class="section container">
		<div class="head">
			<span class="eyebrow">{COPY.simulator.eyebrow}</span>
			<h2>{COPY.simulator.title}</h2>
			<p>{COPY.simulator.subtitle}</p>
		</div>
		<div class="card sim">
			<div class="tabs">
				{#each ATTACK_SCENARIOS as sc}
					<button
						type="button"
						class="tab"
						class:on={sc.id === active.id}
						onclick={() => (selectedId = sc.id)}
					>
						<small>{sc.badge}</small>
						<span>{sc.title}</span>
					</button>
				{/each}
			</div>
			<div class="detail">
				<pre class="code-block">{active.call}</pre>
				<div class="verdict">
					<div class="vtop">
						<span
							class="badge"
							class:badge-red={active.verdict === "blocked"}
							class:badge-amber={active.verdict ===
								"pending_human"}
							class:badge-green={active.verdict === "approved"}
						>
							{active.verdictLabel}
						</span>
						<span class="mono muted">{active.latencyMs}</span>
					</div>
					<p>{active.explanation}</p>
					<div class="vfoot">
						<div>
							<small class="muted">Rule</small>
							<div class="mono rulecode">{active.ruleCode}</div>
						</div>
						<div>
							<small class="muted">Unauthorized loss</small>
							<div class="zero">$0.00</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section id="platform" class="section container">
		<div class="head">
			<span class="eyebrow">{COPY.features.eyebrow}</span>
			<h2>{COPY.features.title}</h2>
		</div>
		<div class="bento">
			{#each COPY.features.items as f, i}
				<div class="card feat" class:wide={i === 0 || i === 3}>
					<span class="badge badge-blue">{f.tag}</span>
					<h3>{f.title}</h3>
					<p class="muted">{f.desc}</p>
				</div>
			{/each}
		</div>
	</section>

	<section class="section container">
		<div class="head">
			<span class="eyebrow">{COPY.steps.eyebrow}</span>
			<h2>{COPY.steps.title}</h2>
		</div>
		<div class="grid-2 steps">
			<div class="col">
				{#each COPY.steps.items as s}
					<div class="card step">
						<span class="num mono">{s.num}</span>
						<div>
							<h3>{s.title}</h3>
							<p class="muted">{s.desc}</p>
						</div>
					</div>
				{/each}
			</div>
			<div class="window">
				<div class="window-bar">
					<span class="tl r"></span><span class="tl y"></span><span
						class="tl g"
					></span>
					<span class="mono muted title">mcp config</span>
				</div>
				<pre class="code-block flat">{mcpSnippet}</pre>
			</div>
		</div>
	</section>

	<section id="pricing" class="section container">
		<div class="head center">
			<span class="eyebrow">{COPY.pricing.eyebrow}</span>
			<h2>{COPY.pricing.title}</h2>
		</div>
		<div class="pricing-grid">
			{#each COPY.pricing.tiers as t}
				<div class="card tier" class:featured={t.featured}>
					{#if t.featured}<span class="badge badge-blue pop">
							Most popular
						</span>{/if}
					<h3>{t.name}</h3>
					<div class="price">
						<strong>{t.price}</strong><span class="muted">
							{t.period}
						</span>
					</div>
					<p class="muted">{t.desc}</p>
					<ul>
						{#each t.features as feat}<li>✓ {feat}</li>{/each}
					</ul>
					<a href={t.href} class="btn" class:btn-primary={t.featured}>
						{t.cta}
					</a>
				</div>
			{/each}
		</div>
	</section>

	<section class="cta container">
		<div class="cta-box">
			<h2>{COPY.finalCta.title}</h2>
			<a href={data.user ? "/app" : "/register"} class="btn btn-primary">
				{COPY.finalCta.cta} →
			</a>
		</div>
	</section>
</main>

<footer class="footer container">
	<span>
		<span class="logo"></span> Perkfold · Open source spend control for AI agents
	</span>
	<div class="flinks">
		<a href="/login">Sign in</a>
		<a href="/register">Sign up</a>
		<a href="/api/health">Status</a>
	</div>
</footer>

<style>
	.announce {
		text-align: center;
		font-size: 0.8rem;
		padding: 9px 16px;
		background: linear-gradient(
			90deg,
			rgba(124, 108, 255, 0.18),
			rgba(61, 214, 198, 0.14)
		);
		border-bottom: 1px solid var(--border);
		color: #dcd8ff;
	}
	.announce a {
		margin-left: 8px;
		font-weight: 600;
		text-decoration: underline;
	}
	.dot {
		display: inline-block;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--accent-2);
		margin-right: 8px;
		box-shadow: 0 0 8px var(--accent-2);
	}
	.nav {
		position: sticky;
		top: 0;
		z-index: 30;
		background: rgba(5, 6, 10, 0.75);
		backdrop-filter: blur(14px);
		border-bottom: 1px solid var(--border);
	}
	.nav-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 62px;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 1.05rem;
	}
	.logo {
		color: var(--accent);
		font-size: 1.2rem;
	}
	.links {
		display: flex;
		gap: 28px;
		font-size: 0.88rem;
		color: var(--muted);
	}
	.links a:hover {
		color: var(--text);
	}
	.actions {
		display: flex;
		gap: 8px;
	}
	.hero {
		position: relative;
		overflow: hidden;
		padding: 84px 0 56px;
	}
	.glow {
		position: absolute;
		inset: -200px 0 auto 0;
		height: 620px;
		background: radial-gradient(
				520px 320px at 30% 40%,
				rgba(124, 108, 255, 0.35),
				transparent 70%
			),
			radial-gradient(
				480px 300px at 70% 35%,
				rgba(61, 214, 198, 0.22),
				transparent 70%
			);
		filter: blur(20px);
		pointer-events: none;
	}
	.hero-inner {
		position: relative;
		text-align: center;
	}
	.pill {
		display: inline-block;
		padding: 5px 14px;
		border-radius: 999px;
		border: 1px solid var(--border-strong);
		background: rgba(255, 255, 255, 0.03);
		font-size: 0.78rem;
		font-weight: 600;
		color: #c9d0ea;
		margin-bottom: 24px;
	}
	.hero h1 {
		margin: 0 0 20px;
		font-size: clamp(2.6rem, 6.4vw, 4.8rem);
		line-height: 1.04;
		letter-spacing: -0.04em;
		font-weight: 800;
	}
	.grad {
		background: linear-gradient(90deg, #a79bff, #3dd6c6);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}
	.sub {
		max-width: 660px;
		margin: 0 auto 30px;
		font-size: 1.12rem;
		color: var(--muted);
	}
	.ctas {
		display: flex;
		justify-content: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.fine {
		margin: 14px 0 40px;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.window {
		max-width: 860px;
		margin: 0 auto;
		text-align: left;
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: var(--bg-elevated);
		box-shadow: 0 30px 80px rgba(124, 108, 255, 0.15);
		overflow: hidden;
	}
	.window-bar {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 11px 14px;
		border-bottom: 1px solid var(--border);
		background: var(--panel);
	}
	.tl {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}
	.tl.r {
		background: #ff5f57;
	}
	.tl.y {
		background: #febc2e;
	}
	.tl.g {
		background: #28c840;
	}
	.title {
		margin-left: 8px;
		font-size: 0.74rem;
	}
	.window-body {
		padding: 8px 6px;
	}
	.line {
		display: grid;
		grid-template-columns: 110px 1fr auto 240px;
		align-items: center;
		gap: 12px;
		padding: 11px 14px;
		border-bottom: 1px solid var(--border);
		font-size: 0.84rem;
	}
	.line:last-child {
		border-bottom: none;
	}
	.amt {
		font-weight: 700;
	}
	.rule {
		font-size: 0.74rem;
		color: var(--muted);
		text-align: right;
	}
	.strip {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 14px;
		padding: 28px 24px 8px;
		font-size: 0.82rem;
	}
	.logos {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 12px 34px;
		font-weight: 700;
		color: #5d6788;
		font-size: 1.02rem;
	}
	.section {
		padding: 76px 24px 8px;
	}
	.head {
		max-width: 700px;
		margin-bottom: 30px;
	}
	.head.center {
		margin-left: auto;
		margin-right: auto;
		text-align: center;
	}
	.eyebrow {
		display: inline-block;
		font-size: 0.74rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--accent);
		margin-bottom: 8px;
	}
	.head h2 {
		margin: 0 0 10px;
		font-size: clamp(1.8rem, 3.4vw, 2.5rem);
		letter-spacing: -0.03em;
		line-height: 1.12;
	}
	.head p {
		margin: 0;
		color: var(--muted);
		font-size: 1.02rem;
	}
	.bad {
		color: #fca5a5;
	}
	.good {
		color: #86efac;
	}
	.sim {
		display: grid;
		grid-template-columns: 330px 1fr;
		gap: 20px;
	}
	.tabs {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.tab {
		text-align: left;
		padding: 12px 14px;
		border-radius: 12px;
		border: 1px solid var(--border);
		background: var(--bg-elevated);
		color: var(--text);
		cursor: pointer;
		display: flex;
		flex-direction: column;
		gap: 3px;
		font-family: inherit;
	}
	.tab small {
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--accent);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.tab span {
		font-size: 0.86rem;
		font-weight: 600;
	}
	.tab.on {
		border-color: var(--accent);
		background: rgba(124, 108, 255, 0.1);
	}
	.detail {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.verdict {
		background: var(--bg-elevated);
		border: 1px solid var(--border);
		border-radius: 12px;
		padding: 18px;
	}
	.vtop {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 10px;
	}
	.verdict p {
		margin: 0 0 14px;
	}
	.vfoot {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		border-top: 1px solid var(--border);
		padding-top: 12px;
	}
	.rulecode {
		font-size: 0.82rem;
		color: #c4bcff;
	}
	.zero {
		font-size: 1.4rem;
		font-weight: 800;
		color: var(--green);
	}
	.bento {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 16px;
	}
	.feat h3 {
		margin: 14px 0 8px;
		font-size: 1.1rem;
		letter-spacing: -0.01em;
	}
	.feat p {
		margin: 0;
		font-size: 0.9rem;
	}
	.feat.wide {
		grid-column: span 2;
		background: linear-gradient(
			135deg,
			rgba(124, 108, 255, 0.1),
			var(--panel)
		);
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.step {
		display: flex;
		gap: 16px;
		align-items: flex-start;
	}
	.num {
		width: 30px;
		height: 30px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgba(124, 108, 255, 0.18);
		color: #c4bcff;
		font-weight: 700;
	}
	.step h3 {
		margin: 0 0 4px;
		font-size: 1rem;
	}
	.step p {
		margin: 0;
		font-size: 0.88rem;
	}
	.flat {
		border: none;
		border-radius: 0;
	}
	.pricing-grid {
		max-width: 820px;
		margin: 0 auto;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 20px;
	}
	@media (max-width: 760px) {
		.pricing-grid {
			grid-template-columns: 1fr;
		}
	}
	.tier {
		display: flex;
		flex-direction: column;
		gap: 10px;
		position: relative;
	}
	.tier.featured {
		border-color: var(--accent);
		box-shadow: 0 0 50px rgba(124, 108, 255, 0.18);
	}
	.pop {
		position: absolute;
		top: -12px;
		left: 50%;
		transform: translateX(-50%);
		white-space: nowrap;
		box-shadow: 0 4px 14px rgba(10, 10, 15, 0.5);
	}
	.tier h3 {
		margin: 0;
	}
	.price {
		display: flex;
		align-items: baseline;
		gap: 6px;
	}
	.price strong {
		font-size: 2.4rem;
		line-height: 1;
		letter-spacing: -0.03em;
	}
	.price .muted {
		font-size: 0.95rem;
		font-weight: 500;
	}
	.tier ul {
		list-style: none;
		padding: 0;
		margin: 6px 0 auto;
		display: flex;
		flex-direction: column;
		gap: 9px;
		font-size: 0.88rem;
		color: #cfd6ee;
	}
	.cta {
		padding: 80px 24px 20px;
	}
	.cta-box {
		text-align: center;
		padding: 56px 24px;
		border-radius: 22px;
		border: 1px solid var(--border-strong);
		background: radial-gradient(
				500px 220px at 50% 0%,
				rgba(124, 108, 255, 0.3),
				transparent 70%
			),
			var(--panel);
	}
	.cta-box h2 {
		margin: 0 auto 22px;
		max-width: 620px;
		font-size: clamp(1.7rem, 3.4vw, 2.4rem);
		letter-spacing: -0.03em;
		line-height: 1.15;
	}
	.footer {
		margin-top: 40px;
		padding: 26px 24px 40px;
		border-top: 1px solid var(--border);
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		font-size: 0.84rem;
		color: var(--muted);
	}
	.flinks {
		display: flex;
		gap: 18px;
	}
	@media (max-width: 900px) {
		.links {
			display: none;
		}
		.sim {
			grid-template-columns: 1fr;
		}
		.bento {
			grid-template-columns: 1fr;
		}
		.feat.wide {
			grid-column: auto;
		}
		.line {
			grid-template-columns: 1fr auto;
		}
		.line .who,
		.line .rule {
			display: none;
		}
	}
</style>
