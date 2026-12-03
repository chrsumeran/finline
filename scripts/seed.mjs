// Fills one account in the local database with sample data, so every screen has something to
// show: 16 fish over three generations with drawn photos, spawns at every stage, care logs,
// reminders due today and later, and photos with suggested tags waiting for review.
//
//   pnpm db:seed                          sample@example.com, created if it doesn't exist
//   pnpm db:seed --email you@example.com  another account
//   pnpm db:seed --reset                  replace everything the account already has
//
// Local only: it reads the keys from `supabase status` and refuses any other host. It signs in as
// the account and writes like the app does, so row level security applies. Dates are relative to
// today, so the reminders are due whenever you run it.

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { drawFish, paletteOf } from './sample-photo.mjs';

const BUCKET = 'fish-photos';

// ---------- The sample data ----------
// Days are relative to today: -3 is three days ago. Fish and spawns refer to each other by key.

/** Fish bought in, then the fry kept from two spawns. */
const FISH = [
	{ key: 'atlas', name: 'Atlas', sex: 'male', tail_type: 'halfmoon', fin_length: 'long', color: 'royal_blue', pattern: 'solid', carries: ['double_tail'], source: 'Online breeder', born: -300, added: -240, notes: 'Proven breeder with a full 180° spread.' },
	{ key: 'luna', name: 'Luna', sex: 'female', tail_type: 'halfmoon', fin_length: 'long', color: 'turquoise', pattern: 'butterfly', source: 'Local breeder', born: -280, added: -235, notes: 'Lays big clutches. Chases the male after spawning, so separate them quickly.' },
	{ key: 'ember', name: 'Ember', sex: 'male', tail_type: 'crowntail', fin_length: 'long', color: 'red', pattern: 'solid', source: 'Fish store', born: -330, added: -190 },
	{ key: 'pearl', name: 'Pearl', sex: 'female', tail_type: 'halfmoon_plakat', fin_length: 'short', color: 'white', pattern: 'solid', source: 'Club auction', born: -250, added: -150 },
	{ key: 'onyx', name: 'Onyx', sex: 'male', tail_type: 'halfmoon', fin_length: 'long', color: 'black', pattern: 'solid', source: 'Online breeder', born: -260, added: -120 },
	{ key: 'marigold', name: 'Marigold', sex: 'female', tail_type: 'plakat', fin_length: 'short', color: 'yellow', pattern: 'solid', source: 'Local breeder', born: -220, added: -100 },
	{ key: 'nishiki', name: 'Nishiki', sex: 'male', tail_type: 'halfmoon_plakat', fin_length: 'short', color: 'white', pattern: 'koi', source: 'Club auction', born: -200, added: -60, notes: 'Carries the marble gene, so the patches keep changing.' },
	{ key: 'iris', name: 'Iris', sex: 'female', tail_type: 'delta', fin_length: 'long', color: 'cambodian', pattern: 'solid', source: 'Local breeder', born: -210, added: -45 },
	{ key: 'oldBlue', name: 'Old Blue', sex: 'male', tail_type: 'veiltail', fin_length: 'long', color: 'steel_blue', pattern: 'solid', status: 'deceased', source: 'Fish store', born: -800, added: -700, notes: 'The first betta. Lived to about two.' },

	{ key: 'nova', name: 'Nova', from: 'atlasLuna', sex: 'female', tail_type: 'halfmoon', fin_length: 'long', color: 'royal_blue', pattern: 'solid', double_tail: true, added: -150, notes: 'The only double tail in the spawn.' },
	{ key: 'orion', name: 'Orion', from: 'atlasLuna', sex: 'male', tail_type: 'halfmoon', fin_length: 'long', color: 'turquoise', pattern: 'butterfly', added: -150 },
	{ key: 'sirius', name: 'Sirius', from: 'atlasLuna', sex: 'male', tail_type: 'halfmoon', fin_length: 'long', color: 'royal_blue', pattern: 'butterfly', added: -150 },
	{ key: 'vega', name: 'Vega', from: 'atlasLuna', sex: 'female', tail_type: 'halfmoon', fin_length: 'long', color: 'steel_blue', pattern: 'solid', status: 'sold', added: -150, notes: 'Sold to a club member.' },

	// Too young to sex. Nova is double tail, so every fry carries the gene.
	{ key: 'fry1', name: 'Ember × Nova 1', from: 'emberNova', sex: 'unknown', fin_length: 'long', carries: ['double_tail'], added: -20 },
	{ key: 'fry2', name: 'Ember × Nova 2', from: 'emberNova', sex: 'unknown', carries: ['double_tail'], added: -20 },
	{ key: 'fry3', name: 'Ember × Nova 3', from: 'emberNova', sex: 'unknown', carries: ['double_tail'], added: -20 }
];

/** One spawn at every stage, with the day it reached each one. */
const SPAWNS = [
	{ key: 'atlasLuna', sire: 'atlas', dam: 'luna', status: 'done', added: -212, conditioning: -211, spawned: -205, hatched: -203, freeSwimming: -200, maleRemoved: -200, growingOut: -196, fryCount: 64, notes: 'Big nest under the floating leaf. Kept four, sold the rest at the club auction.' },
	{ key: 'emberPearl', sire: 'ember', dam: 'pearl', status: 'failed', added: -130, conditioning: -129, spawned: -125, notes: "The eggs turned white by day two. Pearl wasn't ready." },
	{ key: 'emberNova', sire: 'ember', dam: 'nova', status: 'growing_out', added: -66, conditioning: -65, spawned: -60, hatched: -58, freeSwimming: -55, maleRemoved: -55, growingOut: -45, fryCount: 38, notes: 'Grow-out tub, 50% water change every day.' },
	{ key: 'siriusMarigold', sire: 'sirius', dam: 'marigold', status: 'free_swimming', added: -14, conditioning: -13, spawned: -9, hatched: -7, freeSwimming: -3, maleRemoved: -3, notes: 'Microworms and vinegar eels twice a day.' },
	{ key: 'onyxLuna', sire: 'onyx', dam: 'luna', status: 'hatched', added: -8, conditioning: -7, spawned: -5, hatched: -3, notes: 'Onyx is guarding the nest well.' },
	{ key: 'nishikiPearl', sire: 'nishiki', dam: 'pearl', status: 'spawned', added: -6, conditioning: -5, spawned: -2, notes: 'Second try for Pearl, with a calmer male.' },
	{ key: 'orionIris', sire: 'orion', dam: 'iris', status: 'conditioning', added: -2, conditioning: -1, notes: 'Blackworms twice a day, jarred side by side.' },
	{ key: 'onyxNova', sire: 'onyx', dam: 'nova', status: 'planned', added: -1, notes: 'After Onyx is done with the current fry.' }
];

// The app's stage reminders (src/lib/spawnDefaults.ts): each is due `days` after its stage, at 9:00.
const STAGE_REMINDERS = [
	{ stage: 'spawned', title: 'Check for hatching', days: 2 },
	{ stage: 'hatched', title: 'Fry should be free-swimming — remove the male', days: 3 },
	{ stage: 'freeSwimming', title: 'Start live/small foods', days: 2 },
	{ stage: 'growingOut', title: 'Check fry for jarring males', days: 8 * 7 }
];

/**
 * Photos, oldest first. `maturity` below 1 draws a younger, smaller, paler fish. `tags` stores a
 * suggestion as if the photo had been analyzed: `review` leaves it waiting on the photo's page.
 */
const PHOTOS = [
	{ fish: 'oldBlue', day: -400 },
	{ fish: 'atlas', day: -150, tags: 'reviewed' },
	{ fish: 'nova', day: -175, maturity: 0.35 },
	{ fish: 'vega', day: -150, maturity: 0.55 },
	{ fish: 'nova', day: -110, maturity: 0.75, tags: 'reviewed' },
	{ fish: 'luna', day: -90 },
	{ fish: 'orion', day: -60 },
	{ fish: 'sirius', day: -45 },
	{ fish: 'ember', day: -40 },
	{ fish: 'pearl', day: -30 },
	{ fish: 'marigold', day: -20 },
	{ fish: 'iris', day: -15 },
	{ fish: 'atlas', day: -12 },
	{
		fish: 'nova',
		day: -7,
		tags: 'review',
		suggest: {
			color: { value: 'royal_blue', alternatives: ['steel_blue', 'turquoise'], confidence: 'medium' },
			notes: 'The body reads between royal and steel blue in this light.'
		}
	},
	{
		fish: 'onyx',
		day: -4,
		tags: 'review',
		suggest: {
			tail_type: { value: 'super_delta', confidence: 'medium' },
			notes: 'The tail spreads a little under 180°, so it may be a super delta.'
		}
	},
	{
		fish: 'fry1',
		day: -3,
		maturity: 0.4,
		draw: { color: 'red' },
		tags: 'review',
		suggest: {
			tail_type: { value: 'unsure', confidence: 'low' },
			fin_length: { value: 'long', confidence: 'medium' },
			double_tail: { value: false, confidence: 'medium' },
			color: { value: 'red', alternatives: ['orange'], confidence: 'medium' },
			pattern: { value: 'unsure', confidence: 'low' },
			notes: 'A young fish: the color and fins are still developing.'
		}
	},
	{
		fish: 'nishiki',
		day: -2,
		tags: 'review',
		suggest: {
			color: { value: 'white', alternatives: ['orange', 'red'], confidence: 'medium' },
			pattern: { value: 'marble', confidence: 'medium' },
			notes: 'Koi and marble look alike, and the patches may still change.'
		}
	}
];

/** Care, newest first. `minutesAgo` for today's entries; otherwise a day and a time. */
const LOGS = [
	{ minutesAgo: 40, kind: 'feeding', note: 'Frozen bloodworms for the adults, microworms for both fry tubs.' },
	{ minutesAgo: 150, kind: 'water_change', note: '30% on all tanks, gravel vac in the grow-out tub.' },
	{ day: -1, at: [19, 10], kind: 'health', fish: 'ember', note: 'Fin edges are clear and new growth is showing.' },
	{ day: -3, at: [18, 30], kind: 'water_change', note: '25%, topped up with aged water.' },
	{ day: -3, at: [8, 45], kind: 'note', fish: 'sirius', note: 'Moved out of the fry tank: the fry are free-swimming.' },
	{ day: -4, at: [18, 0], kind: 'feeding', note: 'Pellets, three each, and daphnia.' },
	{ day: -6, at: [20, 15], kind: 'health', fish: 'ember', note: 'Torn tail after flaring at the mirror. Clean water, watching it.' },
	{ day: -6, at: [18, 30], kind: 'note', fish: 'nishiki', note: 'Moved to the spawning tank with Pearl.' },
	{ day: -7, at: [18, 30], kind: 'water_change', note: '30% on all tanks.' },
	{ day: -9, at: [7, 50], kind: 'feeding', fish: 'luna', note: 'Conditioning: blackworms twice a day.' },
	{ day: -10, at: [18, 30], kind: 'water_change', note: '30% on all tanks.' },
	{ day: -11, at: [21, 0], kind: 'note', note: 'New heater in the grow-out tub, set to 28 °C.' },
	{ day: -13, at: [9, 20], kind: 'health', fish: 'onyx', note: 'Fins slightly clamped; fine again after the water change.' },
	{ day: -14, at: [18, 30], kind: 'water_change', note: '50% in the grow-out tub, 30% elsewhere.' },
	{ day: -31, at: [8, 0], kind: 'note', fish: 'oldBlue', note: 'Passed away overnight, at about two years old.' },
	{ day: -34, at: [19, 30], kind: 'health', fish: 'oldBlue', note: 'Not eating, staying near the surface.' }
];

// ---------- Running it ----------

const { values: options } = parseArgs({
	options: {
		email: { type: 'string', default: 'sample@example.com' },
		reset: { type: 'boolean', default: false }
	}
});
const email = options.email.trim().toLowerCase();

const stack = localStack();
const { client, userId, created } = await signInAs(email);

const { count, error: countError } = await client.from('fish').select('id', { count: 'exact', head: true });
if (countError) fail(`Couldn't read ${email}'s fish: ${countError.message}`);
if (count && !options.reset) {
	fail(
		`${email} already has ${count} fish. Run again with --reset to replace everything it has: ` +
			'fish, photos, spawns, care logs and reminders.'
	);
}
if (options.reset) await removeEverything();

const fishIds = Object.fromEntries(FISH.map((fish) => [fish.key, randomUUID()]));
const spawnIds = Object.fromEntries(SPAWNS.map((spawn) => [spawn.key, randomUUID()]));
const spawnOf = Object.fromEntries(SPAWNS.map((spawn) => [spawn.key, spawn]));

// Fish first, then the spawns that name them, then which spawn each fry came from.
await insert(
	'fish',
	FISH.map((fish) => ({
		id: fishIds[fish.key],
		name: fish.name,
		sex: fish.sex,
		status: fish.status ?? 'active',
		tail_type: fish.tail_type ?? null,
		fin_length: fish.fin_length ?? null,
		double_tail: fish.double_tail ?? false,
		color: fish.color ?? null,
		pattern: fish.pattern ?? null,
		carries: fish.carries ?? [],
		source: fish.source ?? null,
		// Fry were born the day they hatched.
		birth_date: day(fish.from ? spawnOf[fish.from].hatched : fish.born),
		notes: fish.notes ?? null,
		created_at: at(fish.added, 12)
	}))
);
await insert(
	'spawns',
	SPAWNS.map((spawn) => ({
		id: spawnIds[spawn.key],
		sire_id: fishIds[spawn.sire],
		dam_id: fishIds[spawn.dam],
		status: spawn.status,
		conditioning_on: day(spawn.conditioning),
		spawned_on: day(spawn.spawned),
		hatched_on: day(spawn.hatched),
		free_swimming_on: day(spawn.freeSwimming),
		growing_out_on: day(spawn.growingOut),
		male_removed_on: day(spawn.maleRemoved),
		fry_count: spawn.fryCount ?? null,
		notes: spawn.notes ?? null,
		created_at: at(spawn.added, 12)
	}))
);
for (const spawn of SPAWNS) {
	const fry = FISH.filter((fish) => fish.from === spawn.key).map((fish) => fishIds[fish.key]);
	if (fry.length === 0) continue;
	const { error } = await client.from('fish').update({ spawn_id: spawnIds[spawn.key] }).in('id', fry);
	if (error) fail(`Couldn't link the fry to their spawn: ${error.message}`);
}

// Every stage reminder up to each spawn's current stage. The ones still open are the latest
// stage's; earlier ones were done on the day.
const reminders = [];
for (const spawn of SPAWNS) {
	const reached = STAGE_REMINDERS.filter((reminder) => spawn[reminder.stage] !== undefined);
	for (const [index, reminder] of reached.entries()) {
		const due = spawn[reminder.stage] + reminder.days;
		const open = index === reached.length - 1 && spawn.status !== 'done' && spawn.status !== 'failed';
		reminders.push({
			spawn_id: spawnIds[spawn.key],
			title: reminder.title,
			due_at: at(due, 9),
			done_at: open ? null : at(due, 10, 5)
		});
	}
}
await insert('reminders', reminders);

await insert(
	'care_logs',
	LOGS.map((log) => ({
		fish_id: log.fish ? fishIds[log.fish] : null,
		kind: log.kind,
		note: log.note,
		logged_at:
			log.minutesAgo !== undefined
				? new Date(Date.now() - log.minutesAgo * 60_000).toISOString()
				: at(log.day, ...log.at)
	}))
);

const fishByKey = Object.fromEntries(FISH.map((fish) => [fish.key, fish]));
for (const [index, photo] of PHOTOS.entries()) {
	const fish = fishByKey[photo.fish];
	const fishId = fishIds[photo.fish];
	const traits = { ...fish, ...photo.draw };
	process.stdout.write(`\rDrawing and uploading photos: ${index + 1} of ${PHOTOS.length}`);
	const path = `${userId}/${fishId}/${randomUUID()}.png`;
	const image = drawFish(traits, { maturity: photo.maturity ?? 1, seed: index + 1 });
	const { error } = await client.storage.from(BUCKET).upload(path, image, { contentType: 'image/png' });
	if (error) fail(`\nCouldn't upload a photo: ${error.message}`);
	await insert('photos', [
		{
			fish_id: fishId,
			storage_path: path,
			taken_at: at(photo.day, 11, 30),
			ai_tags: photo.tags ? suggestion(traits, photo.suggest) : null,
			// Not a real model's answer, so it isn't labeled as one.
			ai_model: photo.tags ? 'sample-data' : null,
			reviewed: photo.tags === 'reviewed'
		}
	]);
}
process.stdout.write('\n');

console.log(
	`${created ? 'Created' : 'Filled'} ${email}: ${FISH.length} fish, ${PHOTOS.length} photos, ` +
		`${SPAWNS.length} spawns, ${LOGS.length} care logs and ${reminders.length} reminders.`
);
console.log(
	`Sign in to the app as ${email}. The code is in Mailpit: ${stack.mailpitUrl ?? 'http://127.0.0.1:54324'}`
);

// ---------- Helpers ----------

function fail(message) {
	console.error(message);
	process.exit(1);
}

/** The local stack's URL and keys, from the Supabase CLI. Never printed. */
function localStack() {
	let output;
	try {
		output = execFileSync('supabase', ['status', '-o', 'env'], {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore']
		});
	} catch {
		fail("Local Supabase isn't running. Start it with `pnpm db:start`, then run this again.");
	}
	const env = {};
	for (const line of output.split('\n')) {
		const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
		if (match) env[match[1]] = match[2];
	}
	if (!env.API_URL || !env.ANON_KEY || !env.SERVICE_ROLE_KEY) {
		fail("`supabase status` didn't list the API URL and keys. Is the local stack running?");
	}
	const { hostname } = new URL(env.API_URL);
	if (!['127.0.0.1', 'localhost', '[::1]'].includes(hostname)) {
		fail(`Refusing to seed ${env.API_URL}: this script is for the local stack only.`);
	}
	return { url: env.API_URL, anonKey: env.ANON_KEY, serviceRoleKey: env.SERVICE_ROLE_KEY, mailpitUrl: env.MAILPIT_URL };
}

/** Finds or creates the account, then signs in as it with a one-off magic link token. */
async function signInAs(address) {
	const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
	const admin = createClient(stack.url, stack.serviceRoleKey, noSession);

	let user;
	for (let page = 1; !user; page++) {
		const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
		if (error) fail(`Couldn't list the local accounts: ${error.message}`);
		user = data.users.find((candidate) => candidate.email?.toLowerCase() === address);
		if (data.users.length < 200) break;
	}
	if (!user) {
		const { error } = await admin.auth.admin.createUser({ email: address, email_confirm: true });
		if (error) fail(`Couldn't create ${address}: ${error.message}`);
	}

	const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email: address });
	if (linkError) fail(`Couldn't sign in as ${address}: ${linkError.message}`);
	const userClient = createClient(stack.url, stack.anonKey, noSession);
	const { data, error } = await userClient.auth.verifyOtp({
		type: 'magiclink',
		token_hash: link.properties.hashed_token
	});
	if (error || !data.user) fail(`Couldn't sign in as ${address}: ${error?.message ?? 'no session'}`);
	return { client: userClient, userId: data.user.id, created: !user };
}

/** Deletes the account's photos, spawns, fish, care logs and reminders. Its push devices stay. */
async function removeEverything() {
	const bucket = client.storage.from(BUCKET);
	const { data: folders, error } = await bucket.list(userId, { limit: 1000 });
	if (error) fail(`Couldn't list the old photos: ${error.message}`);
	const paths = [];
	for (const folder of folders) {
		const { data: files, error: listError } = await bucket.list(`${userId}/${folder.name}`, { limit: 1000 });
		if (listError) fail(`Couldn't list the old photos: ${listError.message}`);
		paths.push(...files.map((file) => `${userId}/${folder.name}/${file.name}`));
	}
	if (paths.length > 0) {
		const { error: removeError } = await bucket.remove(paths);
		if (removeError) fail(`Couldn't delete the old photos: ${removeError.message}`);
	}
	// Spawns before fish: a spawn's parents can't be deleted while it names them.
	for (const table of ['reminders', 'spawns', 'photos', 'care_logs', 'fish']) {
		const { error: deleteError } = await client.from(table).delete().eq('user_id', userId);
		if (deleteError) fail(`Couldn't clear ${table}: ${deleteError.message}`);
	}
}

async function insert(table, rows) {
	const { error } = await client.from(table).insert(rows);
	if (error) fail(`Couldn't add ${table}: ${error.message}`);
}

/** Tags as the photo analysis stores them, agreeing with the fish's traits unless `changes` says otherwise. */
function suggestion(fish, changes = {}) {
	const sure = (value) => ({ value: value ?? 'unsure', confidence: value ? 'high' : 'low' });
	return {
		tail_type: sure(fish.tail_type),
		fin_length: sure(fish.fin_length),
		double_tail: { value: fish.double_tail ?? false, confidence: 'high' },
		color: { ...sure(fish.color), alternatives: [] },
		pattern: sure(fish.pattern),
		palette: paletteOf(fish),
		notes: '',
		...changes
	};
}

/** The local day `offset` days from today, as YYYY-MM-DD, or null for a missing offset. */
function day(offset) {
	if (offset === undefined) return null;
	const now = new Date();
	const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
	const pad = (part) => String(part).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A moment `offset` days from today at a local time, as an ISO timestamp. */
function at(offset, hour, minute = 0) {
	const now = new Date();
	return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute).toISOString();
}
