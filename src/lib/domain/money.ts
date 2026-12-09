/** Browser-safe money helpers (no Node imports). */
export function formatMoneyFromCents(cents: number, currency = 'USD'): string {
	const amount = (cents / 100).toFixed(2);
	const upper = currency.toUpperCase();
	if (upper === 'BRL') return `R$ ${amount}`;
	if (upper === 'EUR') return `€${amount}`;
	if (upper === 'USDC') return `${amount} USDC`;
	return `$${amount} ${upper}`;
}
