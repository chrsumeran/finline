import { SvelteMap } from 'svelte/reactivity';
import { ITEM_KINDS, type ItemKind } from '#lib/tanks/catalog.js';
import type { TankEditor } from '#lib/tanks3d/editor.js';

/** Pictures of the pieces for the library and the list, drawn once and kept while the app is open. */
export const pictures = new SvelteMap<ItemKind, string>();

/** Draws the pictures still missing, one a frame, until all are drawn or `stopped` says to stop. */
export async function drawPictures(editor: TankEditor, stopped: () => boolean): Promise<void> {
	for (const kind of ITEM_KINDS) {
		if (stopped()) return;
		if (pictures.has(kind)) continue;
		const url = await editor.thumbnail(kind);
		if (!pictures.has(kind)) pictures.set(kind, url);
	}
}
