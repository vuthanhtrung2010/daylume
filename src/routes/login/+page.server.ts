import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { users } from '#lib/server/db/schema';
import {
	createSession,
	normalizeEmail,
	setSessionCookie,
	verifyPassword
} from '#lib/server/auth';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) {
		redirect(303, '/');
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, locals, cookies, url }) => {
		if (!locals.db) {
			return fail(500, {
				email: '',
				error: 'Database binding (DB) is not available. Run with Wrangler or Cloudflare Workers.'
			});
		}

		const formData = await request.formData();
		const email = normalizeEmail(String(formData.get('email') ?? ''));
		const password = String(formData.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { email, error: 'Please enter both email and password.' });
		}

		const found = await locals.db
			.select()
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		const user = found[0];
		if (!user) {
			return fail(400, { email, error: 'Invalid email or password.' });
		}

		const valid = await verifyPassword(password, user.passwordHash);
		if (!valid) {
			return fail(400, { email, error: 'Invalid email or password.' });
		}

		const session = await createSession(locals.db, user.id);
		setSessionCookie(cookies, session.token, session.expiresAt, url.protocol === 'https:');

		redirect(303, '/');
	}
};
