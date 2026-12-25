import type { LayoutServerLoad } from './$types';

import { normalizeEmail } from '#lib/server/auth';
import { sha256Hex } from '#lib/server/crypto';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = locals.user;
	if (!user) return { user: null };
	const hash = await sha256Hex(normalizeEmail(user.email));
	const words = user.name.trim().split(/\s+/);
	const initials = words
		.filter((_, index) => index === 0 || index === words.length - 1)
		.map((word) => Array.from(word)[0])
		.join('')
		.toUpperCase();
	return {
		user,
		initials,
		avatarUrl: `https://gravatar.com/avatar/${hash}?s=80&d=404&r=g`
	};
};
