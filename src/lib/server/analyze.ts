import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { ANTHROPIC_API_KEY, ANTHROPIC_MODEL } from '$app/env/private';
import { parseAnalysis, suggestionSchema, type AiTags } from '#lib/analysis.js';
import { TRAITS, type TraitOption } from '#lib/traits.js';

/** Whether the server has an API key, so the app offers tag suggestions at all. */
export function analysisConfigured(): boolean {
	return Boolean(ANTHROPIC_API_KEY);
}

const list = (options: readonly TraitOption[]) => options.map(({ value, label }) => `${value} (${label})`).join(', ');

const SYSTEM_PROMPT = `You suggest trait tags from photos of betta fish for a hobbyist breeder's records. The breeder checks every suggestion before it is saved, so when the photo doesn't show a trait clearly, answer "unsure" instead of guessing.`;

// Built from the trait library, so the prompt always offers exactly the values the app accepts.
const TASK_PROMPT = `Suggest tags for the betta in this photo.

Use these values, or "unsure":
- tail_type: ${list(TRAITS.tail_type.options)}
- fin_length: ${list(TRAITS.fin_length.options)}. Plakat types have short fins.
- color, the main body color: ${list(TRAITS.color.options)}. Use "other" for a color that isn't listed.
- pattern: ${list(TRAITS.pattern.options)}
- double_tail: true if the tail fin is split into two lobes, false if it is a single fin.

Steel blue, royal blue and turquoise look alike and shift with the light. When the body is one of these blues, put the other likely blues in color.alternatives.

Give each trait a confidence: high when the photo shows it clearly, medium when it is likely but the photo leaves some doubt, low when it is a guess.
color.alternatives: other colors from the list that the fish could be, most likely first. Empty if there are none.
palette: hex colors such as #1f4fa8, taken from the photo: body (the main body color), fins, accent (the strongest secondary color, or the body color if there is none) and iridescence (the metallic sheen, or the body color if none shows).
notes: at most two short sentences on anything that made the tags less certain, such as lighting, angle or blur. Empty if nothing did.

If the photo shows no betta, answer "unsure" with low confidence for every trait and say so in notes.`;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;

function toBase64(bytes: Uint8Array): string {
	let binary = '';
	// In chunks, so a large photo doesn't overflow the argument list.
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(binary);
}

export type AnalysisResult =
	| { ok: true; tags: AiTags; model: string }
	| { ok: false; status: number; message: string };

const TRY_AGAIN = "The tags couldn't be suggested. Try again.";

let client: Anthropic | undefined;

/** Asks Claude for tags on one photo. Never writes anything: the caller stores the suggestion. */
export async function analyzePhoto(photo: Blob): Promise<AnalysisResult> {
	client ??= new Anthropic({ apiKey: ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 });
	const mediaType = IMAGE_TYPES.find((type) => type === photo.type) ?? 'image/jpeg';
	const data = toBase64(new Uint8Array(await photo.arrayBuffer()));

	let response: Anthropic.Beta.BetaMessage;
	try {
		response = await client.beta.messages.create({
			model: ANTHROPIC_MODEL,
			max_tokens: 16000,
			// If the model declines, the API retries on its recommended fallback model, where it has one.
			betas: ['server-side-fallback-2026-07-01'],
			fallbacks: 'default',
			// Tagging one photo is a quick visual call, so low effort keeps the wait short.
			output_config: { effort: 'low', format: betaZodOutputFormat(suggestionSchema) },
			system: SYSTEM_PROMPT,
			messages: [
				{
					role: 'user',
					content: [
						{ type: 'image', source: { type: 'base64', media_type: mediaType, data } },
						{ type: 'text', text: TASK_PROMPT }
					]
				}
			]
		});
	} catch (error) {
		return failure(error);
	}

	if (response.stop_reason === 'refusal') {
		console.error('Photo analysis declined', response.stop_details?.category ?? 'no category');
		return { ok: false, status: 422, message: "This photo couldn't be tagged. Try a different photo." };
	}
	if (response.stop_reason === 'max_tokens') {
		console.error('Photo analysis ran out of tokens');
		return { ok: false, status: 502, message: TRY_AGAIN };
	}

	const text = response.content.find((block) => block.type === 'text')?.text ?? '';
	const tags = parseAnalysis(text);
	if (!tags) {
		console.error('Photo analysis answered in an unexpected shape');
		return { ok: false, status: 502, message: TRY_AGAIN };
	}
	return { ok: true, tags, model: response.model };
}

function failure(error: unknown): AnalysisResult {
	console.error('Photo analysis failed', error);
	if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
		return { ok: false, status: 503, message: "Tag suggestions aren't set up correctly on this server." };
	}
	if (error instanceof Anthropic.RateLimitError) {
		return { ok: false, status: 503, message: 'Too many photos at once. Try again in a minute.' };
	}
	if (error instanceof Anthropic.APIConnectionTimeoutError) {
		return { ok: false, status: 504, message: 'That took too long. Try again.' };
	}
	if (error instanceof Anthropic.APIError) {
		return { ok: false, status: 502, message: TRY_AGAIN };
	}
	throw error;
}
