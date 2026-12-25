const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
	const binary = atob(base64);
	const bytes = new Uint8Array(new ArrayBuffer(binary.length));
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
	return bytesToBase64(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
	const clean = hex.trim();
	if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
		throw new Error('TOKEN_ENCRYPTION_KEY must be a valid 64-character hex string');
	}
	const bytes = new Uint8Array(new ArrayBuffer(clean.length / 2));
	for (let i = 0; i < clean.length; i += 2) {
		bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
	}
	return bytes;
}

export function randomToken(byteLength = 32): string {
	const bytes = new Uint8Array(byteLength);
	crypto.getRandomValues(bytes);
	return bytesToBase64Url(bytes);
}

export async function sha256Hex(input: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
	return bytesToHex(new Uint8Array(digest));
}

async function importAesKey(secretHexOrBase64: string): Promise<CryptoKey> {
	const trimmed = secretHexOrBase64.trim();
	if (!trimmed) {
		throw new Error('TOKEN_ENCRYPTION_KEY is not configured');
	}

	let keyBytes: Uint8Array<ArrayBuffer>;
	if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
		keyBytes = hexToBytes(trimmed);
	} else {
		const decoded = base64ToBytes(trimmed);
		if (decoded.byteLength !== 32) {
			throw new Error('TOKEN_ENCRYPTION_KEY must decode to 32 bytes (64 hex chars or 32-byte base64)');
		}
		keyBytes = decoded;
	}

	return crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, [
		'encrypt',
		'decrypt'
	]);
}

export async function encryptSecret(plaintext: string, keySecret: string): Promise<string> {
	const key = await importAesKey(keySecret);
	const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
	const ciphertext = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv },
		key,
		encoder.encode(plaintext)
	);
	return `${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(ciphertext))}`;
}

export async function decryptSecret(payload: string, keySecret: string): Promise<string> {
	const parts = payload.split(':');
	if (parts.length !== 2) {
		throw new Error('Invalid encrypted secret format');
	}
	const [ivB64, cipherB64] = parts;
	const key = await importAesKey(keySecret);
	const iv = base64ToBytes(ivB64);
	const ciphertext = base64ToBytes(cipherB64);
	const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
	return decoder.decode(plaintext);
}
