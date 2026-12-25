import { describe, expect, it } from 'bun:test';
import { hashPassword, normalizeEmail, verifyPassword } from './auth';

describe('auth utilities', () => {
	it('hashes passwords with bcrypt and verifies correctly', async () => {
		const hash = await hashPassword('SuperSecret!123');
		expect(hash.startsWith('$2')).toBe(true);
		expect(await verifyPassword('SuperSecret!123', hash)).toBe(true);
		expect(await verifyPassword('WrongPassword', hash)).toBe(false);
	});

	it('normalizes email addresses', () => {
		expect(normalizeEmail('  User@Example.COM ')).toBe('user@example.com');
	});
});
