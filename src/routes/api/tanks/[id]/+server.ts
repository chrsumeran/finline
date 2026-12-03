import { z } from 'zod';
import { isUuid } from '#lib/ids.js';
import { isPreview, savePreview } from '#lib/server/tanks.js';
import { readTankName } from '#lib/tanks/form.js';
import { compactLayout, layoutSchema, type TankLayout } from '#lib/tanks/layout.js';
import type { RequestHandler } from './$types';

const bodySchema = z.object({
	name: z.string(),
	fish_id: z.uuid().nullable(),
	layout: layoutSchema
});

/**
 * Saves a tank from the editor: its name, resident and layout, and now and then a new preview
 * picture. The editor sends a form with the tank as JSON in `tank` and the picture in `preview`;
 * when the page is closing it sends the JSON alone, which is all a closing page can send.
 */
export const PUT: RequestHandler = async ({ params, request, locals: { supabase, user } }) => {
	if (!user) return Response.json({ message: 'Sign in again to save.' }, { status: 401 });
	if (!isUuid(params.id)) return Response.json({ message: 'Tank not found.' }, { status: 404 });

	let json: unknown;
	let preview: unknown;
	const type = request.headers.get('content-type') ?? '';
	try {
		if (type.startsWith('multipart/form-data')) {
			const form = await request.formData();
			const tank = form.get('tank');
			json = typeof tank === 'string' ? JSON.parse(tank) : null;
			preview = form.get('preview');
		} else {
			json = await request.json();
		}
	} catch {
		return Response.json({ message: "The tank couldn't be read." }, { status: 400 });
	}

	const body = bodySchema.safeParse(json);
	if (!body.success) {
		return Response.json({ message: body.error.issues[0]?.message ?? "The tank couldn't be read." }, { status: 400 });
	}
	const name = readTankName(body.data.name);
	if ('error' in name) return Response.json({ message: name.error }, { status: 400 });

	// Row level security only finds the user's own tank, and only lets one of their own fish in.
	const { data, error } = await supabase
		.from('tanks')
		.update({
			name: name.name,
			fish_id: body.data.fish_id,
			layout: compactLayout(body.data.layout as TankLayout),
			updated_at: new Date().toISOString()
		})
		.eq('id', params.id)
		.select('updated_at');
	if (error) {
		console.error('Could not save tank', error);
		return Response.json({ message: 'Could not save the tank.' }, { status: 500 });
	}
	if (data.length === 0) return Response.json({ message: 'Tank not found.' }, { status: 404 });

	if (isPreview(preview)) {
		await savePreview(supabase, user.id, params.id, preview).catch((cause) => {
			// The tank is saved; the list shows the last picture until the next one goes up.
			console.error('Could not save tank preview', cause);
		});
	}
	return Response.json({ updatedAt: data[0].updated_at });
};
