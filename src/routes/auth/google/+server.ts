import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { randomToken } from '#lib/server/crypto';
import { buildGoogleAuthUrl, GOOGLE_OAUTH_STATE_COOKIE } from '#lib/server/google';

export const GET: RequestHandler = async ({ locals, cookies, url }) => {
	if (!locals.user) {
		redirect(303, '/login');
	}

	const clientId = locals.env?.GOOGLE_CLIENT_ID;
	const redirectUri = `${url.origin}/auth/google/callback`;

	if (!clientId) {
		error(500, 'Google OAuth is not configured (missing GOOGLE_CLIENT_ID).');
	}

	const state = randomToken(24);
	cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: 60 * 10
	});

	const loginHint = url.searchParams.get('login_hint') ?? undefined;
	const authUrl = buildGoogleAuthUrl({
		clientId,
		redirectUri,
		state,
		loginHint
	});

	return new Response(null, {
		status: 302,
		headers: {
			Location: authUrl
		}
	});
};
