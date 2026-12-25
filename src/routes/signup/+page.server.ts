import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { users } from '#lib/server/db/schema';
import {
	createSession,
	hashPassword,
	normalizeEmail,
	setSessionCookie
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
				name: '',
				email: '',
				error: 'Database binding (DB) is not available. Run with Wrangler or Cloudflare Workers.'
			});
		}

		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const email = normalizeEmail(String(formData.get('email') ?? ''));
		const password = String(formData.get('password') ?? '');
		const confirmPassword = String(formData.get('confirmPassword') ?? '');

		if (!name || name.length < 2) {
			return fail(400, { name, email, error: 'Please enter your name (at least 2 characters).' });
		}
		if (!email || !email.includes('@')) {
			return fail(400, { name, email, error: 'Please enter a valid email address.' });
		}
		if (password.length < 8) {
			return fail(400, { name, email, error: 'Password must be at least 8 characters long.' });
		}
		if (password !== confirmPassword) {
			return fail(400, { name, email, error: 'Passwords do not match.' });
		}

		const existing = await locals.db
			.select({ id: users.id })
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		if (existing.length > 0) {
			return fail(409, { name, email, error: 'An account with this email already exists.' });
		}

		const now = Date.now();
		const passwordHash = await hashPassword(password);
		const userId = crypto.randomUUID();

		await locals.db.insert(users).values({
			id: userId,
			email,
			passwordHash,
			name,
			createdAt: now,
			updatedAt: now
		});

		const session = await createSession(locals.db, userId);
		setSessionCookie(cookies, session.token, session.expiresAt, url.protocol === 'https:');

		redirect(303, '/accounts?welcome=1');
	}
};
