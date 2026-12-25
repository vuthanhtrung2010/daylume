import type { Database } from '#lib/server/db';

declare global {
	namespace App {
		interface Env {
			DB: D1Database;
			GOOGLE_CLIENT_ID: string;
			GOOGLE_CLIENT_SECRET: string;
			TOKEN_ENCRYPTION_KEY: string;
		}

		interface Platform {
			env: Env;
			ctx: ExecutionContext;
			caches: CacheStorage;
		}

		interface Locals {
			db: Database;
			env: Env;
			user: {
				id: string;
				email: string;
				name: string;
			} | null;
			session: {
				id: string;
				expiresAt: number;
			} | null;
		}
	}
}

export {};
