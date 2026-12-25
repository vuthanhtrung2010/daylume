import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'daylume',
		compatibilityDate: '2026-04-01',
		compatibilityFlags: ['nodejs_compat'],
		observability: {
			enabled: true
		},
		env: {
			DB: bindings.d1({
				name: 'daylume',
				id: 'ba6cb5c3-680e-4478-8237-1a2118694c0b'
			}),
			ASSETS: bindings.assets()
		}
	}
});
