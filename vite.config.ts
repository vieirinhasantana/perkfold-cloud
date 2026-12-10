import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import adapterNetlify from '@sveltejs/adapter-netlify';
import adapterNode from '@sveltejs/adapter-node';

const adapter = process.env.NETLIFY ? adapterNetlify() : adapterNode({ out: 'build' });

export default defineConfig({
	plugins: [
		sveltekit({
			adapter,
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:'],
					'font-src': ['self', 'data:'],
					'frame-src': ['none'],
					'frame-ancestors': ['none'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'connect-src': ['self']
				}
			}
		})
	],
	ssr: {
		external: ['node:sqlite']
	}
});
