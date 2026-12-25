import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import type { Database } from './db';
import { sessions, users } from './db/schema';
import { randomToken, sha256Hex } from './crypto';

export const SESSION_COOKIE_NAME = 'daylume_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
export const BCRYPT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
	return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
	return bcrypt.compare(password, hash);
}

export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

export async function createSession(db: Database, userId: string) {
	const token = randomToken(32);
	const id = await sha256Hex(token);
	const expiresAt = Date.now() + SESSION_TTL_MS;

	await db.insert(sessions).values({
		id,
		userId,
		expiresAt
	});

	return { token, id, expiresAt };
}

export async function validateSessionToken(db: Database, token: string) {
	const id = await sha256Hex(token);
	const rows = await db
		.select({
			sessionId: sessions.id,
			expiresAt: sessions.expiresAt,
			userId: users.id,
			email: users.email,
			name: users.name
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, id))
		.limit(1);

	const row = rows[0];
	if (!row) return null;

	const now = Date.now();
	if (row.expiresAt <= now) {
		await db.delete(sessions).where(eq(sessions.id, row.sessionId));
		return null;
	}

	return {
		session: { id: row.sessionId, expiresAt: row.expiresAt },
		user: { id: row.userId, email: row.email, name: row.name }
	};
}

export async function invalidateSession(db: Database, sessionId: string) {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export function setSessionCookie(
	cookies: Cookies,
	token: string,
	expiresAt: number,
	isSecure: boolean
) {
	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure,
		expires: new Date(expiresAt)
	});
}

export function clearSessionCookie(cookies: Cookies, isSecure: boolean) {
	cookies.delete(SESSION_COOKIE_NAME, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure
	});
}
