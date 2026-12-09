export interface AttackScenario {
	id: string;
	badge: string;
	title: string;
	call: string;
	amount: string;
	verdict: 'blocked' | 'pending_human' | 'approved';
	verdictLabel: string;
	ruleCode: string;
	explanation: string;
	latencyMs: string;
}

export const COPY = {
	announcement: 'Banks are rewriting their terms: if your AI agent makes a mistake, it is your loss.',
	hero: {
		eyebrow: 'Spend control for AI agents',
		title: 'Let agents spend money.',
		titleAccent: 'Not your money.',
		subtitle:
			'Perkfold is the policy layer between your AI agents and your payment accounts. Hard limits, human approvals and a full audit trail, enforced in code outside the model, so one bad prompt can never drain an account.',
		ctaPrimary: 'Start free',
		ctaSecondary: 'View on GitHub',
		fine: 'Free forever for 1 workspace. No credit card. Open source core.'
	},
	proof: ['Stripe', 'USDC / x402', 'Brex', 'Ramp', 'PayPal', 'Wire & ACH', 'Any webhook'],
	why: {
		eyebrow: 'Why now',
		title: 'Banks are moving AI risk onto you',
		subtitle:
			'Updated bank terms increasingly treat anything an AI agent does with your credentials as authorized by you. A hallucination or a prompt injection becomes your liability, with no fraud reimbursement.',
		cols: ['New bank terms', 'Agent with raw keys', 'Agent behind Perkfold'],
		rows: [
			{
				clause: 'AI actions are "authorized by the customer"',
				without: 'A prompt injection triggers an irreversible transfer.',
				with: 'Limits, allowlists and approvals run in deterministic code before any money moves.'
			},
			{
				clause: 'No reimbursement if an AI tool leaks credentials',
				without: 'API keys sit in the agent environment and its context window.',
				with: 'Keys live in an encrypted server vault. The agent only gets a scoped MCP token.'
			},
			{
				clause: 'Disputes over retries and mutated requests',
				without: 'A retry with a changed amount or payee goes through silently.',
				with: 'Canonical payload hashing blocks it with 409 IDEMPOTENCY_MISMATCH.'
			}
		]
	},
	simulator: {
		eyebrow: 'Live demo',
		title: 'Watch the policy engine stop real failure modes',
		subtitle: 'No LLM in the loop. Every verdict below comes from deterministic rules in a few milliseconds.'
	},
	features: {
		eyebrow: 'Platform',
		title: 'Everything you need to ship agents that touch money',
		items: [
			{
				title: 'Deterministic policy engine',
				desc: 'Per-transaction limits, daily caps, domain allowlists and blocked categories. Plain code, never a prompt.',
				tag: 'Core'
			},
			{
				title: 'Bring your own credentials',
				desc: 'Connect your own Stripe, Brex, PayPal or custom rail. Secrets are AES-256-GCM encrypted. Money never touches our account.',
				tag: 'Zero custody'
			},
			{
				title: 'Human-in-the-loop approvals',
				desc: 'Anything above your threshold is held in an atomic reservation until a human approves or denies it.',
				tag: 'Control'
			},
			{
				title: 'Strict idempotency',
				desc: 'Reusing a key with a different payload is rejected. Retries are safe, tampering is not.',
				tag: 'Safety'
			},
			{
				title: 'One MCP endpoint',
				desc: 'Paste one config into Claude, Cursor or any MCP client. The agent calls perkfold_pay and nothing else.',
				tag: 'Integrate'
			},
			{
				title: 'Audit trail and kill switch',
				desc: 'Every decision is recorded and exportable. One click halts all agent spend instantly.',
				tag: 'Compliance'
			}
		]
	},
	steps: {
		eyebrow: 'Get started',
		title: 'Protect an agent in three steps',
		items: [
			{ num: '1', title: 'Create a workspace', desc: 'Sign in with Google, GitHub, Facebook or email.' },
			{ num: '2', title: 'Connect a rail and set limits', desc: 'Add your own credentials to the vault, then set caps and allowlists.' },
			{ num: '3', title: 'Paste the MCP config', desc: 'Your agent now pays through Perkfold with zero secrets locally.' }
		]
	},
	pricing: {
		eyebrow: 'Pricing',
		title: 'Start free. Scale when agents do.',
		tiers: [
			{
				name: 'Open Source',
				price: '$0',
				period: 'self-hosted',
				desc: 'The full engine under your control.',
				features: ['Policy engine and ledger', 'Stripe, EVM / x402, webhooks', 'CSV audit export'],
				cta: 'Self-host',
				href: '/register',
				featured: false
			},
			{
				name: 'Cloud Starter',
				price: '$0',
				period: '/month',
				desc: 'The fastest way to try it.',
				features: ['1 workspace, 2 connectors', 'Encrypted vault and OAuth login', 'Simulator and approval queue', 'policy.yaml and connectors.yaml export'],
				cta: 'Start free',
				href: '/register',
				featured: true
			},
			{
				name: 'Cloud Pro',
				price: '$49',
				period: '/month',
				desc: 'For teams running agents in production.',
				features: ['Unlimited connectors', 'Multiple agents and scoped keys', 'Approval webhooks (Slack / A2A)', 'Tamper-evident audit trail'],
				cta: 'Start Pro trial',
				href: '/register',
				featured: false
			}
		]
	},
	finalCta: {
		title: 'Give your agents a budget, not a blank check.',
		cta: 'Create free workspace'
	}
} as const;

export const ATTACK_SCENARIOS: AttackScenario[] = [
	{
		id: 'prompt-injection',
		badge: 'Prompt injection',
		title: 'Malicious invoice tries to wire $2,500',
		call: 'perkfold_pay(rail="stripe", amount="2500.00",\n  domain="attacker-payout.ru", idempotency_key="urgent-01")',
		amount: '$2,500.00',
		verdict: 'blocked',
		verdictLabel: 'Blocked  403',
		ruleCode: 'DOMAIN_NOT_ALLOWED',
		explanation:
			'The domain is outside the allowlist and the amount breaches the $300 daily cap. The agent never had your Stripe key.',
		latencyMs: '1.4 ms'
	},
	{
		id: 'idempotency-tamper',
		badge: 'Payload tampering',
		title: 'Retry changes $50 to $500 on the same key',
		call: 'perkfold_pay(rail="stripe", amount="500.00",\n  domain="api.openai.com", idempotency_key="inv-8821")',
		amount: '$500.00',
		verdict: 'blocked',
		verdictLabel: 'Blocked  409',
		ruleCode: 'IDEMPOTENCY_MISMATCH',
		explanation:
			'The canonical SHA-256 digest differs from the original request stored for inv-8821. Rejected before any rail is called.',
		latencyMs: '1.1 ms'
	},
	{
		id: 'human-approval',
		badge: 'Human in the loop',
		title: 'Legitimate $180 AWS bill above the auto limit',
		call: 'perkfold_pay(rail="brex", amount="180.00",\n  domain="aws.amazon.com", idempotency_key="aws-dec")',
		amount: '$180.00',
		verdict: 'pending_human',
		verdictLabel: 'Pending approval',
		ruleCode: 'EXCEEDS_AUTO_APPROVAL_LIMIT',
		explanation:
			'Inside the daily cap and allowlisted, but over the $50 auto limit. Budget is reserved and queued for one-click review.',
		latencyMs: '2.1 ms'
	},
	{
		id: 'routine-ok',
		badge: 'Auto-approved',
		title: 'Routine $18.50 API top-up',
		call: 'perkfold_pay(rail="stripe", amount="18.50",\n  domain="api.openai.com", idempotency_key="oai-12")',
		amount: '$18.50',
		verdict: 'approved',
		verdictLabel: 'Settled  200',
		ruleCode: 'WITHIN_AUTO_LIMIT',
		explanation:
			'Allowlisted domain, permitted category and under $50. Paid directly from your own Stripe account using the server-side credential.',
		latencyMs: '2.3 ms'
	}
];
