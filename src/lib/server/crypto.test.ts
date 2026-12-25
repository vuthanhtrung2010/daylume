import { describe, expect, it } from 'bun:test';
import { decryptSecret, encryptSecret, randomToken, sha256Hex } from './crypto';

const KEY_A = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const KEY_B = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

describe('crypto utilities', () => {
	it('encrypts and decrypts secrets round-trip with random IV', async () => {
		const secret = 'ya29.a0AfH6SMC_example_oauth_token';
		const enc1 = await encryptSecret(secret, KEY_A);
		const enc2 = await encryptSecret(secret, KEY_A);

		expect(enc1).not.toBe(secret);
		expect(enc1).not.toBe(enc2);
		expect(await decryptSecret(enc1, KEY_A)).toBe(secret);
		expect(await decryptSecret(enc2, KEY_A)).toBe(secret);
	});

	it('fails to decrypt with a different key', async () => {
		const enc = await encryptSecret('top-secret-refresh-token', KEY_A);
		await expect(decryptSecret(enc, KEY_B)).rejects.toThrow();
	});

	it('produces deterministic SHA-256 hex digests', async () => {
		const h1 = await sha256Hex('hello-daylume');
		const h2 = await sha256Hex('hello-daylume');
		expect(h1).toBe(h2);
		expect(h1).toHaveLength(64);
	});

	it('generates distinct random tokens', () => {
		const t1 = randomToken(32);
		const t2 = randomToken(32);
		expect(t1).not.toBe(t2);
		expect(t1.length).toBeGreaterThanOrEqual(40);
	});
});
