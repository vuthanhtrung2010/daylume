import type { Handle } from '@sveltejs/kit/hooks';
import { env as cfEnv } from 'cloudflare:workers';
import { getDb } from '#lib/server/db';
import {
	clearSessionCookie,
	SESSION_COOKIE_NAME,
	validateSessionToken
} from '#lib/server/auth';

export const handle: Handle = async ({ event, resolve }) => {
	const runtimeEnv = (cfEnv ?? {}) as Partial<App.Env>;
	const platformEnv = event.platform?.env;
	const dbBinding = runtimeEnv.DB ?? platformEnv?.DB;

	if (dbBinding) {
		event.locals.db = getDb(dbBinding);
		event.locals.env = {
			DB: dbBinding,
			GOOGLE_CLIENT_ID: runtimeEnv.GOOGLE_CLIENT_ID ?? platformEnv?.GOOGLE_CLIENT_ID ?? '',
			GOOGLE_CLIENT_SECRET:
				runtimeEnv.GOOGLE_CLIENT_SECRET ?? platformEnv?.GOOGLE_CLIENT_SECRET ?? '',
			TOKEN_ENCRYPTION_KEY:
				runtimeEnv.TOKEN_ENCRYPTION_KEY ?? platformEnv?.TOKEN_ENCRYPTION_KEY ?? ''
		};
	}

	event.locals.user = null;
	event.locals.session = null;

	const token = event.cookies.get(SESSION_COOKIE_NAME);
	if (token && event.locals.db) {
		const validated = await validateSessionToken(event.locals.db, token);
		if (validated) {
			event.locals.user = validated.user;
			event.locals.session = validated.session;
		} else {
			clearSessionCookie(event.cookies, event.url.protocol === 'https:');
		}
	}

	return resolve(event);
};
