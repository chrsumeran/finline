import { z } from 'zod';
import { sexLabel, traitSummary } from './fish.js';

/** A share link's token: 22 URL-safe characters, from 16 random bytes. */
const TOKEN = /^[A-Za-z0-9_-]{22,64}$/;

export function isShareToken(value: unknown): value is string {
	return typeof value === 'string' && TOKEN.test(value);
}

/** A new, unguessable share token. */
export function newShareToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

/** Where a share link leads, and its banner. */
export const sharePath = (token: string) => `/s/${token}`;
export const bannerPath = (token: string) => `/s/${token}/banner.png`;

const parent = z.object({
	name: z.string(),
	tail_type: z.string().nullable(),
	color: z.string().nullable(),
	pattern: z.string().nullable()
});

/** What the `shared_fish` database function returns: only what a share link may show. */
export const sharedFishSchema = z.object({
	id: z.string(),
	name: z.string(),
	sex: z.string(),
	tail_type: z.string().nullable(),
	fin_length: z.string().nullable(),
	double_tail: z.boolean(),
	color: z.string().nullable(),
	pattern: z.string().nullable(),
	birth_date: z.string().nullable(),
	parents: z.object({ sire: parent, dam: parent }).nullable(),
	photos: z.array(z.string())
});
export type SharedFish = z.infer<typeof sharedFishSchema>;

/** "Male · Halfmoon · Royal blue · Solid", leaving out what isn't known. */
export function shareSummary(fish: Pick<SharedFish, 'sex' | 'tail_type' | 'color' | 'pattern' | 'double_tail'>): string {
	return [fish.sex === 'unknown' ? undefined : sexLabel(fish.sex), traitSummary(fish) || undefined]
		.filter(Boolean)
		.join(' · ');
}

/** The line under a shared link's title, in a chat or a feed. */
export function shareDescription(fish: SharedFish): string {
	const summary = shareSummary(fish);
	const parents = fish.parents ? `Bred from ${fish.parents.sire.name} × ${fish.parents.dam.name}.` : '';
	return [summary ? `${summary}.` : 'A betta.', parents].filter(Boolean).join(' ');
}
