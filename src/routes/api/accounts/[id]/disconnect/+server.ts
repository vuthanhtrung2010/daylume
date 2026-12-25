import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { googleAccounts } from '#lib/server/db/schema';
import { decryptSecret } from '#lib/server/crypto';
import { revokeGoogleToken } from '#lib/server/google';

export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const found = await locals.db
		.select()
		.from(googleAccounts)
		.where(and(eq(googleAccounts.id, params.id), eq(googleAccounts.userId, locals.user.id)))
		.limit(1);

	const account = found[0];
	if (!account) {
		return json({ error: 'Account not found' }, { status: 404 });
	}

	// Best-effort token revocation on Google
	if (locals.env.TOKEN_ENCRYPTION_KEY) {
		const encryptedToRevoke = account.encryptedRefreshToken ?? account.encryptedAccessToken;
		try {
			const token = await decryptSecret(encryptedToRevoke, locals.env.TOKEN_ENCRYPTION_KEY);
			await revokeGoogleToken(token);
		} catch {
			// Continue with local deletion even if revocation fails
		}
	}

	await locals.db
		.delete(googleAccounts)
		.where(and(eq(googleAccounts.id, account.id), eq(googleAccounts.userId, locals.user.id)));

	return json({ disconnected: true });
};
