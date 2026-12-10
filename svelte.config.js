import adapter from '@sveltejs/adapter-netlify';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({
			// Configurações para funcionarem no Netlify
			// edge: false usa funções serverless padrão do Netlify
			// split: false evita a criação de arquivos separados para edge/runtimes
			edge: false,
			split: false
		})
	}
};

export default config;
