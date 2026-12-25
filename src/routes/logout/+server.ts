import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearSessionCookie, invalidateSession } from '#lib/server/auth';

export const POST: RequestHandler = async ({ locals, cookies, url }) => {
	if (locals.session && locals.db) {
		await invalidateSession(locals.db, locals.session.id);
	}
	clearSessionCookie(cookies, url.protocol === 'https:');
	redirect(303, '/login');
};
