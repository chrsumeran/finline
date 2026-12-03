import {
	CanvasTexture,
	DirectionalLight,
	Group,
	HemisphereLight,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	NeutralToneMapping,
	PCFShadowMap,
	PerspectiveCamera,
	Plane,
	PMREMGenerator,
	Raycaster,
	RingGeometry,
	Scene,
	Sprite,
	SpriteMaterial,
	SRGBColorSpace,
	Vector2,
	Vector3,
	WebGLRenderer,
	type Object3D
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BettaLook } from '#lib/fish3d/look.js';
import { buildBetta, type Betta } from '#lib/fish3d/model.js';
import { CATALOG, spec, type ItemKind } from '#lib/tanks/catalog.js';
import {
	clamp,
	GLASS,
	heightAt,
	innerSize,
	sculptSubstrate,
	waterLevel,
	type PlacedItem,
	type SculptMode,
	type TankLayout
} from '#lib/tanks/layout.js';
import { descendants, inside, moveItem, newItem, onPane, paneOf, reseat, type Pane } from '#lib/tanks/placement.js';
import { bodyFrom, fitPiece, topAt, type Body, type Neighbor } from './collide.js';
import { createMaterials, createWaterworks } from './materials.js';
import { buildModel, type Model } from './models/index.js';
import { createSubstrate } from './substrate.js';
import { createSwimmer, FISH_SCALE, type SwimWorld, type Swimmer } from './swim.js';
import { createTank } from './tank.js';

export type ViewName = 'front' | 'side' | 'top' | 'free';

export type Tool = { kind: 'select' } | { kind: 'sculpt'; mode: SculptMode; radius: number };

export type EditorEvents = {
	/**
	 * The layout changed in the view: a piece was dragged or turned, the substrate sculpted, or a
	 * piece settled onto what it rests on. Quiet changes shouldn't be steps to undo.
	 */
	change(layout: TankLayout, options: { quiet: boolean }): void;
	select(id: string | null): void;
	/** Where the selected piece's top is, in CSS pixels from the canvas's top left, for its toolbar. */
	anchor(point: { x: number; y: number } | null): void;
	/** The camera was turned by hand away from a set view: it's free now. */
	view?(name: ViewName): void;
};

export type TankEditor = {
	/**
	 * Shows `layout`. The pieces in `fit` (or all of them) are then moved as little as it takes to
	 * stay inside the glass and clear of the others, and the result reported as a quiet change.
	 */
	setLayout(layout: TankLayout, options?: { fit?: string[] | 'all' }): void;
	setSelected(id: string | null): void;
	setTool(tool: Tool): void;
	setView(view: ViewName): void;
	setResident(look: BettaLook | null): void;
	/** A new piece of `kind` where it was dropped on the canvas, or in an open spot. */
	placeAt(kind: ItemKind, point?: { x: number; y: number }): PlacedItem;
	/**
	 * Moves a piece by `right` and `up` cm as the camera sees it, for the arrow keys: across the
	 * floor (up is away from the camera), or along and up the glass for glass pieces. Returns the
	 * new layout without reporting it as a change.
	 */
	nudge(id: string, right: number, up: number): TankLayout;
	/** A picture of the tank from the front and a little above, with a clear background. */
	snapshot(): Promise<Blob | null>;
	/** A small picture of a piece, as a data URL, for the library. */
	thumbnail(kind: ItemKind): Promise<string>;
	resize(width: number, height: number): void;
	setActive(active: boolean): void;
	setReducedMotion(reduced: boolean): void;
	dispose(): void;
};

/** The teal of the selection, as the app's accent. */
const ACCENT = '#14b8a6';
/** Directions to the camera for each view: around from the front, and up from level. */
const VIEWS: Record<ViewName, { azimuth: number; elevation: number }> = {
	front: { azimuth: 0, elevation: 0.05 },
	side: { azimuth: Math.PI / 2, elevation: 0.05 },
	top: { azimuth: 0, elevation: 1.42 },
	free: { azimuth: 0.55, elevation: 0.3 }
};

type Piece = {
	item: PlacedItem;
	model: Model;
	holder: Group;
	/** The ceiling it was built for, so tall plants can be rebuilt when they move up or down. */
	ceiling: number;
	/** Where it was last fitted to the substrate. */
	fitted: string;
	/** The room it takes up, once it's been needed: null for what other pieces can pass through. */
	body?: Body | null;
};

type Drag =
	| { kind: 'pending'; id: string; pointer: number; start: Vector2; offset: Vector3; moved: boolean }
	| { kind: 'turn'; id: string; pointer: number; start: number; turn: number }
	| { kind: 'sculpt'; pointer: number; last: Vector3 | null }
	/** Turning the view; a click picks `piece`, a locked one, or nothing. */
	| { kind: 'orbit'; pointer: number; start: Vector2; piece: string | null };

/** What a piece is shaped by the water for: plants bend at the surface, a filter's air line leaves it. */
const shapedByWater = (kind: ItemKind) => CATALOG[kind].category === 'plant' || kind === 'sponge_filter';

/**
 * Solid all through, so nothing passes through it: wood, stone and the gear that stands in the
 * tank. Plants keep only their base clear of these; carpets, floaters and leaves pass anywhere.
 */
const isSolid = (kind: ItemKind) =>
	['wood', 'stone'].includes(CATALOG[kind].category) ||
	kind === 'marimo' ||
	kind === 'coconut_cave' ||
	kind === 'sponge_filter' ||
	kind === 'heater';

/** Sits on the substrate, or on wood and stone: not floating, nor on the glass. */
const grounded = (kind: ItemKind) => ['substrate', 'any'].includes(spec(kind).surface);

/** Places around a spot to look for wood or stone to set a piece on, in cm. */
const AROUND = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [3, 3], [-3, -3], [3, -3], [-3, 3]] as const;

/**
 * The 3D tank editor on a canvas: the tank, its substrate and pieces, and the resident betta
 * swimming among them. Pieces are picked and dragged with the pointer; the camera turns, pans and
 * zooms around the tank. Throws when WebGL isn't available.
 */
export function createTankEditor(canvas: HTMLCanvasElement, initial: TankLayout, events: EditorEvents): TankEditor {
	const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
	try {
		return setUp(canvas, renderer, initial, events);
	} catch (error) {
		renderer.dispose();
		renderer.forceContextLoss();
		throw error;
	}
}

function setUp(canvas: HTMLCanvasElement, renderer: WebGLRenderer, initial: TankLayout, events: EditorEvents): TankEditor {
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.toneMapping = NeutralToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFShadowMap;
	// Shadows are drawn again only when something moves; swaying leaves don't need it.
	renderer.shadowMap.autoUpdate = false;

	const scene = new Scene();
	const pmrem = new PMREMGenerator(renderer);
	const room = new RoomEnvironment();
	const environment = pmrem.fromScene(room, 0.04).texture;
	room.dispose();
	scene.environment = environment;
	scene.environmentIntensity = 0.45;

	// Light from above, as an aquarium light, with sky and ground light around it.
	const sky = new HemisphereLight('#f2f7ff', '#4a4034', 0.7);
	const sun = new DirectionalLight('#fff6e8', 2.3);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.bias = -0.0004;
	sun.shadow.normalBias = 0.05;
	sun.shadow.radius = 3;
	const fill = new DirectionalLight('#dfefff', 0.45);
	scene.add(sky, sun, sun.target, fill, fill.target);

	const camera = new PerspectiveCamera(30, 1, 1, 4000);
	// Connected to the canvas after the editor's own listeners, below.
	const controls = new OrbitControls(camera);
	controls.enableDamping = true;
	controls.dampingFactor = 0.12;
	controls.screenSpacePanning = true;
	controls.maxPolarAngle = Math.PI / 2 + 0.12;
	controls.zoomToCursor = true;

	const waterworks = createWaterworks();
	const materials = createMaterials(waterworks);
	// Nothing shows past the glass. Wood, stone and gear are kept inside it, and leaves that reach
	// it lie against it (see materials.ts); these planes cut off anything that still gets through,
	// such as a piece in a tank made smaller.
	const walls = [
		new Plane(new Vector3(1, 0, 0)),
		new Plane(new Vector3(-1, 0, 0)),
		new Plane(new Vector3(0, 0, 1)),
		new Plane(new Vector3(0, 0, -1)),
		new Plane(new Vector3(0, -1, 0))
	];
	const placeWalls = () => {
		const inner = innerSize(layout.size);
		const [left, right, back, front, top] = walls;
		left.constant = right.constant = inner.width / 2 - 0.1;
		back.constant = front.constant = inner.depth / 2 - 0.1;
		top.constant = inner.height;
		waterworks.uGlass.value.set(inner.width / 2 - 0.15, inner.height - 0.15, inner.depth / 2 - 0.15);
	};
	renderer.localClippingEnabled = true;
	for (const material of Object.values(materials)) {
		if (typeof material === 'function') continue;
		material.clippingPlanes = walls;
		material.clipShadows = true;
	}
	const tank = createTank(waterworks);
	const substrate = createSubstrate(waterworks);
	const piecesGroup = new Group();
	scene.add(tank.group, substrate.mesh, piecesGroup);

	// ---------- Selection marks ----------
	const ringGeometry = new RingGeometry(0.94, 1, 72);
	const ringMaterial = new MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.95, depthTest: false });
	const hoverMaterial = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthTest: false });
	const ring = new Mesh(ringGeometry, ringMaterial);
	const hoverRing = new Mesh(ringGeometry, hoverMaterial);
	ring.renderOrder = hoverRing.renderOrder = 20;
	ring.visible = hoverRing.visible = false;
	const knobTexture = knobPicture();
	const knob = new Sprite(new SpriteMaterial({ map: knobTexture, depthTest: false, transparent: true }));
	knob.renderOrder = 21;
	knob.visible = false;
	// In the knob's place on a locked piece: a padlock, as it can't be turned.
	const lockTexture = lockPicture();
	const lockMark = new Sprite(new SpriteMaterial({ map: lockTexture, depthTest: false, transparent: true }));
	lockMark.renderOrder = 21;
	lockMark.visible = false;
	const brushGeometry = new RingGeometry(0.9, 1, 64);
	const brush = new Mesh(brushGeometry, new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthTest: false }));
	brush.rotation.x = -Math.PI / 2;
	brush.renderOrder = 22;
	brush.visible = false;
	scene.add(ring, hoverRing, knob, lockMark, brush);

	// ---------- State ----------
	let layout = initial;
	const pieces = new Map<string, Piece>();
	let selected: string | null = null;
	let hovered: string | null = null;
	let tool: Tool = { kind: 'select' };
	let view: ViewName = 'free';
	let drag: Drag | null = null;
	let active = false;
	let reduced = false;
	let width = 1;
	let height = 1;
	let lastAnchor = '';
	let fish: { betta: Betta; holder: Group; swimmer: Swimmer; key: string } | null = null;
	let flight: { from: Vector3; to: Vector3; fromTarget: Vector3; toTarget: Vector3; start: number } | null = null;
	/** The camera has been turned by hand since it was last put at a view. */
	let turned = false;
	const thumbQueue: { kind: ItemKind; resolve(url: string): void }[] = [];
	const snapQueue: ((blob: Blob | null) => void)[] = [];

	const water = () => waterLevel(layout.size);
	const ceilingFor = (item: PlacedItem) => {
		const surface = spec(item.kind).surface;
		if (surface === 'water' || surface === 'glass') return 0;
		const base = item.y >= 0 ? item.y : heightAt(layout, item.x, item.z);
		return Math.max(2, (water() - base) / item.size);
	};

	// ---------- Pieces ----------
	const addPiece = (item: PlacedItem): Piece => {
		const ceiling = ceilingFor(item);
		const model = buildModel(item.kind, item.seed, { materials, ceiling });
		const holder = new Group();
		holder.userData.pieceId = item.id;
		holder.add(model.object);
		piecesGroup.add(holder);
		const piece: Piece = { item, model, holder, ceiling, fitted: '' };
		pieces.set(item.id, piece);
		return piece;
	};
	const removePiece = (piece: Piece) => {
		piecesGroup.remove(piece.holder);
		piece.model.dispose();
		pieces.delete(piece.item.id);
	};
	const placePiece = (piece: Piece, item: PlacedItem) => {
		piece.item = item;
		const y = item.y >= 0 || item.on === undefined ? item.y : heightAt(layout, item.x, item.z);
		piece.holder.position.set(item.x, y, item.z);
		piece.holder.rotation.set(0, item.turn, 0);
		piece.holder.scale.setScalar(item.size);
		if (piece.model.conform) {
			const key = `${item.x},${y},${item.z},${item.turn},${item.size},${item.on ?? ''}`;
			if (key !== piece.fitted) {
				piece.fitted = key;
				const flat = () => y;
				piece.model.conform(item.on ? flat : (x, z) => heightAt(layout, x, z), { ...item, y });
			}
		}
	};
	/** Builds, moves and takes away pieces to match the layout. `rebuild` reshapes tall plants for where they now stand. */
	const syncPieces = (rebuild = true) => {
		const seen = new Set<string>();
		for (const item of layout.items) {
			seen.add(item.id);
			let piece = pieces.get(item.id);
			if (
				piece &&
				(piece.item.kind !== item.kind ||
					piece.item.seed !== item.seed ||
					(rebuild && shapedByWater(item.kind) && Math.abs(ceilingFor(item) - piece.ceiling) > 1.5))
			) {
				removePiece(piece);
				piece = undefined;
			}
			placePiece(piece ?? addPiece(item), item);
		}
		for (const piece of [...pieces.values()]) if (!seen.has(piece.item.id)) removePiece(piece);
		renderer.shadowMap.needsUpdate = true;
	};

	// ---------- Picking ----------
	const raycaster = new Raycaster();
	const pointer = new Vector2();
	const toPointer = (event: { clientX: number; clientY: number }) => {
		const rect = canvas.getBoundingClientRect();
		pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
		raycaster.setFromCamera(pointer, camera);
		return raycaster;
	};
	const pieceOf = (object: Object3D | null): string | null => {
		for (let at = object; at; at = at.parent) if (typeof at.userData.pieceId === 'string') return at.userData.pieceId;
		return null;
	};
	const pick = (event: PointerEvent): { id: string; point: Vector3 } | null => {
		toPointer(event);
		const hits = raycaster.intersectObjects(piecesGroup.children, true);
		for (const hit of hits) {
			const id = pieceOf(hit.object);
			if (id) return { id, point: hit.point };
		}
		return null;
	};
	const hitsKnob = (event: PointerEvent) => {
		if (!knob.visible) return false;
		toPointer(event);
		raycaster.camera = camera;
		return raycaster.intersectObject(knob, false).length > 0;
	};

	// ---------- Room ----------
	/** The room a piece takes up, made from its triangles the first time it's needed. */
	const bodyOf = (piece: Piece): Body | null => {
		if (piece.body === undefined) {
			const { kind } = piece.item;
			if (isSolid(kind)) piece.body = bodyFrom(trianglesOf(piece.model.object), null);
			// A plant's base, where it comes out of the substrate or the wood.
			else if (CATALOG[kind].category === 'plant') {
				piece.body = bodyFrom(trianglesOf(piece.model.object), null, { cell: 0.4, below: 1, within: 5 });
			} else piece.body = null;
		}
		return piece.body;
	};
	const neighborOf = (piece: Piece): Neighbor | null => {
		const body = bodyOf(piece);
		if (!body) return null;
		const { item } = piece;
		return {
			id: item.id,
			body,
			x: item.x,
			y: piece.holder.position.y,
			z: item.z,
			turn: item.turn,
			size: item.size,
			solid: isSolid(item.kind),
			support: !!spec(item.kind).support
		};
	};
	/**
	 * Where a piece that sits on the substrate or on wood goes when it's wanted at (x, z): all of it
	 * inside the glass, resting on the wood or stone under its middle where it can, and clear of the
	 * pieces around it. `from` is where it was, so it slides around what's in its way.
	 */
	const fitAt = (item: PlacedItem, x: number, z: number, from?: { x: number; z: number }) => {
		const piece = pieces.get(item.id);
		const skip = descendants(layout, item.id);
		skip.add(item.id);
		const neighbors: Neighbor[] = [];
		for (const other of pieces.values()) {
			const neighbor = skip.has(other.item.id) ? null : neighborOf(other);
			if (neighbor) neighbors.push(neighbor);
		}
		const inner = innerSize(layout.size);
		const fitted = fitPiece(
			{
				body: piece ? bodyOf(piece) : null,
				x,
				z,
				turn: item.turn,
				size: item.size,
				climbs: spec(item.kind).surface === 'any',
				solid: isSolid(item.kind)
			},
			{
				bounds: { halfWidth: inner.width / 2, halfDepth: inner.depth / 2 },
				ground: (gx, gz) => heightAt(layout, gx, gz),
				neighbors,
				from
			}
		);
		// `on` always given, so moving off wood onto the substrate clears it.
		return { x: fitted.x, y: fitted.y, z: fitted.z, on: fitted.on } satisfies Partial<PlacedItem>;
	};
	/** Fits the pieces with these ids where they are, one after another. Locked pieces stay. Returns whether any moved. */
	const fitPieces = (ids: Iterable<string>) => {
		let moved = false;
		for (const id of ids) {
			const item = layout.items.find((one) => one.id === id);
			if (!item || item.locked || !grounded(item.kind)) continue;
			const spot = fitAt(item, item.x, item.z, { x: item.x, z: item.z });
			const same =
				Math.abs(spot.x - item.x) < 1e-3 &&
				Math.abs(spot.z - item.z) < 1e-3 &&
				Math.abs(spot.y - item.y) < 1e-3 &&
				spot.on === item.on;
			if (same) continue;
			layout = moveItem(layout, id, spot);
			syncPieces(false);
			moved = true;
		}
		return moved;
	};

	/** Where the pointer's ray meets the substrate, or the level at `y` when it misses. */
	const groundUnder = (ray: Raycaster, y: number): Vector3 | null => {
		const hit = ray.intersectObject(substrate.mesh, false)[0];
		if (hit) return hit.point.clone();
		return ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -y), new Vector3());
	};
	const paneHit = (ray: Raycaster): { pane: Pane; along: number; y: number } | null => {
		const inner = innerSize(layout.size);
		const planes: { pane: Pane; plane: Plane }[] = [
			{ pane: 'back', plane: new Plane(new Vector3(0, 0, 1), inner.depth / 2) },
			{ pane: 'left', plane: new Plane(new Vector3(1, 0, 0), inner.width / 2) },
			{ pane: 'right', plane: new Plane(new Vector3(-1, 0, 0), inner.width / 2) }
		];
		let best: { pane: Pane; along: number; y: number; distance: number } | null = null;
		for (const { pane, plane } of planes) {
			const point = ray.ray.intersectPlane(plane, new Vector3());
			if (!point) continue;
			const along = pane === 'back' ? point.x : point.z;
			const reach = pane === 'back' ? inner.width / 2 : inner.depth / 2;
			if (Math.abs(along) > reach + 4 || point.y < -2 || point.y > inner.height + 4) continue;
			const distance = point.distanceTo(ray.ray.origin);
			if (!best || distance < best.distance) best = { pane, along, y: point.y, distance };
		}
		return best;
	};

	/** Where a piece goes for a point on the canvas, by what it sits on. */
	const placeFor = (item: PlacedItem, ray: Raycaster, offset: Vector3): Partial<PlacedItem> | null => {
		const surface = spec(item.kind).surface;
		if (surface === 'glass') {
			const hit = paneHit(ray);
			if (!hit) return null;
			const placed = onPane(layout, item, hit.pane, hit.along + offset.x, hit.y + offset.y);
			return { x: placed.x, y: placed.y, z: placed.z, turn: placed.turn, on: undefined };
		}
		if (surface === 'water') {
			const point = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -water()), new Vector3());
			if (!point) return null;
			const { x, z } = inside(layout, point.x + offset.x, point.z + offset.z);
			return { x, y: water(), z };
		}
		const ground = groundUnder(ray, item.y);
		if (!ground) return null;
		return fitAt(item, ground.x + offset.x, ground.z + offset.z, { x: item.x, z: item.z });
	};
	/** How far the grabbed point is from the piece's base, so it doesn't jump to the pointer. */
	const grabOffset = (item: PlacedItem, ray: Raycaster): Vector3 => {
		const surface = spec(item.kind).surface;
		if (surface === 'glass') {
			const hit = paneHit(ray);
			if (!hit) return new Vector3();
			const along = item.turn === 0 ? item.x : item.z;
			return new Vector3(along - hit.along, item.y - hit.y, 0);
		}
		const level = surface === 'water' ? water() : item.y;
		const ground = surface === 'water' ? ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -level), new Vector3()) : groundUnder(ray, level);
		if (!ground) return new Vector3();
		return new Vector3(item.x - ground.x, 0, item.z - ground.z);
	};

	// ---------- Settling ----------
	/** Sets pieces tied to wood or stone down on it, once it's built: they come in at a height of -1. */
	const settle = () => {
		let next = layout;
		const tied: string[] = [];
		for (const item of layout.items) {
			if (!item.on) continue;
			const support = pieces.get(item.on);
			if (support && item.y >= 0) continue;
			if (!support) {
				const { x, z } = inside(next, item.x, item.z);
				next = moveItem(next, item.id, { x, z, y: heightAt(next, x, z), on: undefined });
				continue;
			}
			// The spot itself, or near it, where there's a branch to rest on.
			const placed = neighborOf(support);
			const spot = AROUND.map(([dx, dz]) => ({ x: item.x + dx, z: item.z + dz })).find(
				(at) => placed && topAt(placed, at.x, at.z) !== null
			);
			if (spot && placed) {
				next = moveItem(next, item.id, { ...spot, y: topAt(placed, spot.x, spot.z)! });
				tied.push(item.id);
			} else next = moveItem(next, item.id, { y: support.item.y + support.model.height * support.item.size * 0.6 });
		}
		if (next === layout) return;
		layout = next;
		syncPieces();
		// Down onto it, clear of what's already there.
		if (fitPieces(tied)) syncPieces();
		events.change(layout, { quiet: true });
	};

	// ---------- The fish ----------
	const swimWorld = (): SwimWorld => {
		const inner = innerSize(layout.size);
		const obstacles: SwimWorld['obstacles'] = [];
		const rests: SwimWorld['rests'] = [];
		for (const piece of pieces.values()) {
			const { item, model } = piece;
			const category = CATALOG[item.kind].category;
			if (category === 'carpet' || category === 'floating') {
				if (category === 'floating') rests.push([item.x, water() - 2.2, item.z]);
				continue;
			}
			if (item.kind === 'leaf_hammock') {
				const spot = new Vector3(0, 1.1, 4.5).applyMatrix4(piece.holder.matrixWorld);
				rests.push([spot.x, spot.y, spot.z]);
				continue;
			}
			const glass = spec(item.kind).surface === 'glass';
			const h = model.height * item.size;
			obstacles.push({
				center: [item.x, glass ? item.y : item.y + h / 2, item.z],
				radius: glass ? 3 : Math.max(model.radius * 0.7, h / 2) * item.size * (category === 'plant' ? 0.6 : 0.85),
				soft: category === 'plant'
			});
		}
		return {
			min: [-inner.width / 2 + 3, 0, -inner.depth / 2 + 3],
			max: [inner.width / 2 - 3, water() - 2.2, inner.depth / 2 - 3],
			floor: (x, z) => heightAt(layout, x, z),
			obstacles,
			rests
		};
	};
	const restFish = () => {
		if (!fish) return;
		const inner = innerSize(layout.size);
		fish.holder.position.set(-inner.width * 0.08, water() * 0.62, inner.depth * 0.12);
		fish.holder.rotation.set(0, 0.45, 0, 'YXZ');
		fish.betta.pose(null);
	};

	// ---------- Camera ----------
	/** How far back the camera has to be to see the whole tank from a direction. */
	const fitDistance = (azimuth: number, elevation: number) => {
		const { width: W, depth: D, height: H } = layout.size;
		const vertical = (camera.fov * Math.PI) / 360;
		const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
		const toward = new Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
		const right = new Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
		const up = toward.clone().cross(right);
		let distance = 0;
		const center = target();
		for (const sx of [-1, 1]) {
			for (const sy of [-1, 1]) {
				for (const sz of [-1, 1]) {
					const corner = new Vector3((sx * W) / 2, sy > 0 ? H : -GLASS, (sz * D) / 2).sub(center);
					const near = corner.dot(toward);
					distance = Math.max(
						distance,
						(Math.abs(corner.dot(right)) * 1.1) / Math.tan(horizontal) + near,
						(Math.abs(corner.dot(up)) * 1.14) / Math.tan(vertical) + near
					);
				}
			}
		}
		return distance;
	};
	const target = () => new Vector3(0, (layout.size.height - GLASS) * 0.44, 0);
	const viewPosition = (name: ViewName) => {
		const { azimuth, elevation } = VIEWS[name];
		const distance = fitDistance(azimuth, elevation);
		return new Vector3(
			Math.sin(azimuth) * Math.cos(elevation),
			Math.sin(elevation),
			Math.cos(azimuth) * Math.cos(elevation)
		)
			.multiplyScalar(distance)
			.add(target());
	};
	const fly = (name: ViewName, instant = false) => {
		turned = false;
		const to = viewPosition(name);
		const toTarget = target();
		if (instant || reduced) {
			camera.position.copy(to);
			controls.target.copy(toTarget);
			controls.update();
			flight = null;
		} else {
			flight = { from: camera.position.clone(), to, fromTarget: controls.target.clone(), toTarget, start: performance.now() };
		}
		const reach = fitDistance(0, 0.3);
		controls.minDistance = reach * 0.25;
		controls.maxDistance = reach * 2.6;
		requestRender();
	};
	const keepTargetInTank = () => {
		const inner = innerSize(layout.size);
		controls.target.set(
			clamp(controls.target.x, -inner.width / 2, inner.width / 2),
			clamp(controls.target.y, 0, inner.height),
			clamp(controls.target.z, -inner.depth / 2, inner.depth / 2)
		);
	};
	const placeLights = () => {
		const { width: W, depth: D, height: H } = layout.size;
		const reach = Math.hypot(W, D, H) / 2 + 4;
		sun.position.set(W * 0.12, H + 70, D * 0.5 + 12);
		sun.target.position.set(0, 0, 0);
		const shadow = sun.shadow.camera;
		shadow.left = shadow.bottom = -reach;
		shadow.right = shadow.top = reach;
		shadow.near = 10;
		shadow.far = H + 200;
		shadow.updateProjectionMatrix();
		fill.position.set(-W * 0.4, H * 0.6, D * 2 + 60);
		fill.target.position.set(0, H * 0.3, 0);
	};

	// ---------- Marks ----------
	const updateMarks = () => {
		const mark = (mesh: Mesh, id: string | null) => {
			const piece = id ? pieces.get(id) : undefined;
			mesh.visible = !!piece && tool.kind === 'select';
			if (!piece) return;
			const { item, model } = piece;
			const surface = spec(item.kind).surface;
			const { w, h, d } = CATALOG[item.kind].dims;
			if (item.kind === 'heater') {
				// Upright, around it on the glass.
				const out = new Vector3(0, 0, (d / 2) * item.size).applyAxisAngle(new Vector3(0, 1, 0), item.turn);
				mesh.position.set(item.x + out.x, item.y, item.z + out.z);
				mesh.rotation.set(0, item.turn, 0);
				mesh.scale.set((w / 2) * item.size + 1.2, (h / 2) * item.size + 1.2, 1);
			} else if (surface === 'glass') {
				// Flat, around the leaf reaching out from the glass.
				const out = new Vector3(0, 0, (d / 2 + 1) * item.size).applyAxisAngle(new Vector3(0, 1, 0), item.turn);
				const radius = (Math.max(w, d) / 2) * item.size + 0.8;
				mesh.position.set(item.x + out.x, item.y - 0.3 * item.size, item.z + out.z);
				mesh.rotation.set(-Math.PI / 2, 0, 0);
				mesh.scale.set(radius, radius, 1);
			} else {
				const radius = Math.max(2, Math.min(model.radius, Math.max(w, d) * 0.75) * item.size + 0.8);
				mesh.position.set(item.x, (surface === 'water' ? water() : piece.holder.position.y) + 0.15, item.z);
				mesh.rotation.set(-Math.PI / 2, 0, 0);
				mesh.scale.set(radius, radius, 1);
			}
		};
		mark(ring, selected);
		mark(hoverRing, hovered && hovered !== selected ? hovered : null);
		const piece = selected ? pieces.get(selected) : undefined;
		const glass = !!piece && spec(piece.item.kind).surface === 'glass';
		const locked = !!piece?.item.locked;
		knob.visible = !!piece && tool.kind === 'select' && !glass && !locked;
		lockMark.visible = !!piece && tool.kind === 'select' && locked;
		const handle = knob.visible ? knob : lockMark.visible ? lockMark : null;
		if (piece && handle) {
			const size = clamp(Math.hypot(layout.size.width, layout.size.depth) / 30, 1.6, 4);
			handle.scale.set(size, size, 1);
			if (glass) {
				// On the ring, up and to one side.
				handle.position.set(0.71, 0.71, 0).multiply(ring.scale).applyEuler(ring.rotation).add(ring.position);
			} else {
				const radius = ring.scale.x;
				handle.position.set(
					piece.item.x + Math.cos(piece.item.turn) * radius,
					ring.position.y,
					piece.item.z - Math.sin(piece.item.turn) * radius
				);
			}
		}
	};
	const sendAnchor = () => {
		const piece = selected ? pieces.get(selected) : undefined;
		if (!piece || drag?.kind === 'turn') {
			if (lastAnchor !== 'none') {
				lastAnchor = 'none';
				events.anchor(null);
			}
			return;
		}
		const { item, model } = piece;
		const glass = spec(item.kind).surface === 'glass';
		const top = glass ? item.y + (item.kind === 'heater' ? model.height * item.size : 2) : piece.holder.position.y + model.height * item.size;
		const point = new Vector3(item.x, Math.min(top, layout.size.height), item.z).project(camera);
		const visible = point.z < 1 && Math.abs(point.x) <= 1.2 && Math.abs(point.y) <= 1.2;
		const x = ((point.x + 1) / 2) * width;
		const y = ((1 - point.y) / 2) * height;
		const key = visible ? `${Math.round(x)}:${Math.round(y)}` : 'none';
		if (key === lastAnchor) return;
		lastAnchor = key;
		events.anchor(visible ? { x, y } : null);
	};

	// ---------- Drawing ----------
	let clock = 0;
	let last = 0;
	let pending = 0;
	const draw = () => {
		updateMarks();
		renderer.render(scene, camera);
		sendAnchor();
	};
	const frame = (now: number) => {
		pending = 0;
		const seconds = now / 1000;
		const dt = last ? Math.min(0.1, seconds - last) : 0;
		last = seconds;
		if (flight) {
			const t = Math.min(1, (performance.now() - flight.start) / 520);
			const ease = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
			camera.position.lerpVectors(flight.from, flight.to, ease);
			controls.target.lerpVectors(flight.fromTarget, flight.toTarget, ease);
			if (t >= 1) flight = null;
		}
		controls.update();
		keepTargetInTank();
		if (!reduced) {
			clock += dt;
			waterworks.uTime.value = clock;
			for (const piece of pieces.values()) piece.model.animate?.(clock);
			if (fish) {
				const pose = fish.swimmer.step(dt);
				fish.holder.position.set(...pose.position);
				fish.holder.rotation.set(pose.roll, pose.yaw, pose.pitch, 'YXZ');
				fish.betta.pose(clock, { hover: pose.idle, curve: pose.curve });
			}
		}
		const thumb = thumbQueue.shift();
		if (thumb) thumb.resolve(renderThumbnail(thumb.kind));
		const snap = snapQueue.shift();
		if (snap) renderSnapshot(snap);
		draw();
		if (thumbQueue.length || snapQueue.length || flight) requestRender();
	};
	const looping = () => active && !reduced;
	const requestRender = () => {
		if (looping() || pending) return;
		pending = requestAnimationFrame(frame);
	};
	const sync = () => {
		renderer.setAnimationLoop(looping() ? frame : null);
		if (!looping()) {
			last = 0;
			if (reduced) {
				waterworks.uTime.value = 14;
				restFish();
			}
			requestRender();
		}
	};
	// Turning the camera by hand leaves the set view; zooming and panning keep it.
	let interacting = false;
	controls.addEventListener('start', () => {
		interacting = true;
		flight = null;
	});
	controls.addEventListener('end', () => (interacting = false));
	controls.addEventListener('change', () => {
		if (interacting) {
			turned = true;
			if (view !== 'free') {
				const offset = camera.position.clone().sub(controls.target);
				const azimuth = Math.atan2(offset.x, offset.z);
				const elevation = Math.asin(clamp(offset.y / offset.length(), -1, 1));
				const set = VIEWS[view];
				const around = Math.abs(Math.atan2(Math.sin(azimuth - set.azimuth), Math.cos(azimuth - set.azimuth)));
				if (around > 0.03 || Math.abs(elevation - set.elevation) > 0.03) {
					view = 'free';
					events.view?.('free');
				}
			}
		}
		requestRender();
	});

	// ---------- Thumbnails and snapshots ----------
	const thumbScene = new Scene();
	thumbScene.environment = environment;
	thumbScene.environmentIntensity = 0.6;
	const thumbSun = new DirectionalLight('#fff6e8', 2.4);
	thumbSun.position.set(0.4, 1, 0.8);
	thumbScene.add(new HemisphereLight('#f2f7ff', '#4a4034', 0.9), thumbSun);
	const thumbCamera = new PerspectiveCamera(26, 1, 0.5, 500);
	const thumbCanvas = document.createElement('canvas');

	/** Draws a piece into the corner of the canvas and copies it out, before the frame is drawn over it. */
	const renderThumbnail = (kind: ItemKind): string => {
		const size = 160;
		const model = buildModel(kind, 7, { materials, ceiling: 200 });
		const holder = new Group();
		holder.add(model.object);
		holder.rotation.y = spec(kind).surface === 'glass' ? -0.5 : 0.35;
		thumbScene.add(holder);
		holder.updateMatrixWorld(true);
		const { w, h, d } = CATALOG[kind].dims;
		const floating = spec(kind).surface === 'water';
		const glass = spec(kind).surface === 'glass';
		const middle = new Vector3(0, floating ? -model.height * 0.35 : glass ? (kind === 'heater' ? 0 : -0.5) : h * 0.45, glass ? d / 2 : 0);
		const span = Math.max(w, floating ? d * 0.8 : h, d * 0.8) * 1.05;
		const distance = span / 2 / Math.tan((thumbCamera.fov * Math.PI) / 360) + d / 2;
		const elevation = floating ? 0.75 : 0.32;
		thumbCamera.position.set(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance).add(middle);
		thumbCamera.lookAt(middle);
		waterworks.uWater.value = 1e4;
		const saved = waterworks.uCaustics.value;
		waterworks.uCaustics.value = 0;
		const savedMurk = waterworks.uMurk.value;
		waterworks.uMurk.value = 0;
		// No glass around a piece on its own.
		const glassAt = waterworks.uGlass.value.clone();
		waterworks.uGlass.value.setScalar(1e4);
		const ratio = renderer.getPixelRatio();
		renderer.localClippingEnabled = false;
		renderer.setScissorTest(true);
		renderer.setScissor(0, 0, size / ratio, size / ratio);
		renderer.setViewport(0, 0, size / ratio, size / ratio);
		renderer.setClearColor(0x000000, 0);
		renderer.clear();
		renderer.render(thumbScene, thumbCamera);
		thumbCanvas.width = thumbCanvas.height = size;
		const context = thumbCanvas.getContext('2d')!;
		context.clearRect(0, 0, size, size);
		context.drawImage(canvas, 0, canvas.height - size, size, size, 0, 0, size, size);
		renderer.setScissorTest(false);
		renderer.localClippingEnabled = true;
		renderer.setViewport(0, 0, width, height);
		waterworks.uCaustics.value = saved;
		waterworks.uMurk.value = savedMurk;
		waterworks.uGlass.value.copy(glassAt);
		waterworks.uWater.value = water();
		thumbScene.remove(holder);
		model.dispose();
		return thumbCanvas.toDataURL('image/png');
	};

	/** Draws the tank from the 3D view, at the canvas's size, and copies it out at 3:2 for its card. */
	const renderSnapshot = (done: (blob: Blob | null) => void) => {
		const out = document.createElement('canvas');
		out.width = 720;
		out.height = 480;
		const saved = { position: camera.position.clone(), aspect: camera.aspect, target: controls.target.clone() };
		const marks = [ring.visible, hoverRing.visible, knob.visible, lockMark.visible, brush.visible];
		ring.visible = hoverRing.visible = knob.visible = lockMark.visible = brush.visible = false;
		// The largest 3:2 box in the middle of the canvas, in device pixels.
		const ratio = renderer.getPixelRatio();
		const boxW = Math.min(canvas.width, (canvas.height * 3) / 2);
		const boxH = (boxW * 2) / 3;
		const left = (canvas.width - boxW) / 2;
		const bottom = (canvas.height - boxH) / 2;
		camera.aspect = 1.5;
		camera.updateProjectionMatrix();
		camera.position.copy(viewPosition('free'));
		camera.lookAt(target());
		renderer.setScissorTest(true);
		renderer.setScissor(left / ratio, bottom / ratio, boxW / ratio, boxH / ratio);
		renderer.setViewport(left / ratio, bottom / ratio, boxW / ratio, boxH / ratio);
		renderer.render(scene, camera);
		out.getContext('2d')!.drawImage(canvas, left, canvas.height - bottom - boxH, boxW, boxH, 0, 0, out.width, out.height);
		renderer.setScissorTest(false);
		renderer.setViewport(0, 0, width, height);
		camera.aspect = saved.aspect;
		camera.updateProjectionMatrix();
		camera.position.copy(saved.position);
		controls.target.copy(saved.target);
		camera.lookAt(saved.target);
		[ring.visible, hoverRing.visible, knob.visible, lockMark.visible, brush.visible] = marks;
		out.toBlob(
			(blob) => {
				if (blob && blob.type === 'image/webp') done(blob);
				else out.toBlob(done, 'image/png');
			},
			'image/webp',
			0.86
		);
	};

	// ---------- Pointer ----------
	const emit = (quiet = false) => events.change(layout, { quiet });
	const select = (id: string | null) => {
		if (id === selected) return;
		selected = id;
		events.select(id);
		requestRender();
	};

	const onPointerDown = (event: PointerEvent) => {
		if (event.button !== 0 || drag) return;
		if (tool.kind === 'sculpt') {
			const hit = toPointer(event).intersectObject(substrate.mesh, false)[0];
			if (!hit) return;
			controls.enabled = false;
			canvas.setPointerCapture(event.pointerId);
			drag = { kind: 'sculpt', pointer: event.pointerId, last: null };
			sculptAt(hit.point);
			return;
		}
		if (hitsKnob(event) && selected) {
			const piece = pieces.get(selected)!;
			controls.enabled = false;
			canvas.setPointerCapture(event.pointerId);
			drag = { kind: 'turn', id: selected, pointer: event.pointerId, start: angleTo(piece.item, event), turn: piece.item.turn };
			return;
		}
		const hit = pick(event);
		const item = hit ? pieces.get(hit.id)!.item : undefined;
		if (hit && item && !item.locked) {
			select(hit.id);
			controls.enabled = false;
			canvas.setPointerCapture(event.pointerId);
			drag = {
				kind: 'pending',
				id: hit.id,
				pointer: event.pointerId,
				start: new Vector2(event.clientX, event.clientY),
				offset: grabOffset(item, toPointer(event)),
				moved: false
			};
			return;
		}
		// A locked piece stays put: a click picks it, and a drag over it turns the view.
		drag = { kind: 'orbit', pointer: event.pointerId, start: new Vector2(event.clientX, event.clientY), piece: hit?.id ?? null };
	};

	const angleTo = (item: PlacedItem, event: PointerEvent) => {
		const point = toPointer(event).ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -ring.position.y), new Vector3());
		return point ? Math.atan2(-(point.z - item.z), point.x - item.x) : 0;
	};

	const sculptAt = (point: Vector3) => {
		if (tool.kind !== 'sculpt') return;
		const current = drag?.kind === 'sculpt' ? drag : null;
		if (current?.last && current.last.distanceTo(point) < tool.radius * 0.15) return;
		if (current) current.last = point.clone();
		const strength = tool.mode === 'smooth' ? 0.5 : 0.35;
		const heights = sculptSubstrate(layout, point.x, point.z, tool.mode, tool.radius, strength);
		layout = reseat({ ...layout, substrate: { ...layout.substrate, heights } });
		substrate.update(layout);
		syncPieces(false);
		requestRender();
	};

	const onPointerMove = (event: PointerEvent) => {
		if (tool.kind === 'sculpt' && (!drag || drag.kind === 'sculpt')) {
			const hit = toPointer(event).intersectObject(substrate.mesh, false)[0];
			brush.visible = !!hit;
			if (hit) {
				brush.position.set(hit.point.x, hit.point.y + 0.2, hit.point.z);
				brush.scale.setScalar(tool.radius);
				if (drag?.kind === 'sculpt' && drag.pointer === event.pointerId) sculptAt(hit.point);
			}
			requestRender();
			return;
		}
		if (!drag) {
			if (event.pointerType !== 'mouse') return;
			const hit = pick(event);
			const id = hit?.id ?? null;
			canvas.style.cursor = hitsKnob(event) ? 'grab' : id ? 'pointer' : '';
			if (id !== hovered) {
				hovered = id;
				requestRender();
			}
			return;
		}
		if (drag.pointer !== event.pointerId) return;
		if (drag.kind === 'turn') {
			const piece = pieces.get(drag.id);
			if (!piece) return;
			let turn = drag.turn + angleTo(piece.item, event) - drag.start;
			if (event.shiftKey) turn = Math.round(turn / (Math.PI / 12)) * (Math.PI / 12);
			const id = drag.id;
			layout = moveItem(layout, id, { turn });
			// Turned against something, it shifts over to clear it.
			const turned = layout.items.find((item) => item.id === id);
			if (turned && grounded(turned.kind)) {
				layout = moveItem(layout, turned.id, fitAt(turned, turned.x, turned.z, { x: turned.x, z: turned.z }));
			}
			syncPieces(false);
			requestRender();
			return;
		}
		if (drag.kind === 'pending') {
			if (!drag.moved && drag.start.distanceTo(new Vector2(event.clientX, event.clientY)) < 4) return;
			drag.moved = true;
			canvas.style.cursor = 'grabbing';
			const piece = pieces.get(drag.id);
			if (!piece) return;
			const next = placeFor(piece.item, toPointer(event), drag.offset);
			if (!next) return;
			layout = moveItem(layout, drag.id, next);
			syncPieces(false);
			requestRender();
		}
	};

	const onPointerUp = (event: PointerEvent) => {
		if (!drag || drag.pointer !== event.pointerId) return;
		const ended = drag;
		drag = null;
		controls.enabled = true;
		if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
		canvas.style.cursor = '';
		if (ended.kind === 'orbit') {
			if (ended.start.distanceTo(new Vector2(event.clientX, event.clientY)) < 4) select(ended.piece);
			return;
		}
		if (ended.kind === 'pending' && !ended.moved) return;
		// Tall plants reshape for where they now stand.
		syncPieces(true);
		emit();
		if (fish) fish.swimmer.setWorld(swimWorld());
		requestRender();
	};

	const onPointerLeave = () => {
		if (hovered) {
			hovered = null;
			requestRender();
		}
		if (brush.visible && !drag) {
			brush.visible = false;
			requestRender();
		}
	};

	// Ours first, so a press on a piece can stop the camera from turning.
	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('pointermove', onPointerMove);
	canvas.addEventListener('pointerup', onPointerUp);
	canvas.addEventListener('pointercancel', onPointerUp);
	canvas.addEventListener('pointerleave', onPointerLeave);
	controls.connect(canvas);
	canvas.style.touchAction = 'none';

	// ---------- Start ----------
	tank.update(layout);
	substrate.update(layout);
	placeWalls();
	placeLights();
	syncPieces();
	settle();
	fly('free', true);

	return {
		setLayout(next, options = {}) {
			if (next === layout) return;
			const previous = layout;
			layout = next;
			tank.update(layout);
			if (previous.substrate !== next.substrate || previous.size !== next.size) substrate.update(layout);
			syncPieces();
			settle();
			if (options.fit && fitPieces(options.fit === 'all' ? layout.items.map((item) => item.id) : options.fit)) {
				syncPieces();
				emit(true);
			}
			if (selected && !pieces.has(selected)) select(null);
			if (previous.size !== next.size) {
				placeWalls();
				placeLights();
				fly(view);
			}
			if (fish) fish.swimmer.setWorld(swimWorld());
			if (reduced) restFish();
			requestRender();
		},
		setSelected(id) {
			selected = id && pieces.has(id) ? id : null;
			requestRender();
		},
		setTool(next) {
			tool = next;
			brush.visible = false;
			if (next.kind === 'sculpt') hovered = null;
			requestRender();
		},
		setView(name) {
			view = name;
			fly(name);
		},
		setResident(look) {
			const key = look ? JSON.stringify(look) : '';
			if (key === (fish?.key ?? '')) return;
			if (fish) {
				scene.remove(fish.holder);
				fish.betta.dispose();
				fish = null;
			}
			if (look) {
				const betta = buildBetta(look);
				const holder = new Group();
				holder.scale.setScalar(FISH_SCALE);
				holder.add(betta.group);
				scene.add(holder);
				fish = { betta, holder, swimmer: createSwimmer(swimWorld(), look.seed), key };
				if (reduced) restFish();
			}
			requestRender();
		},
		placeAt(kind, point) {
			const support = selected ? pieces.get(selected)?.item : undefined;
			const item = newItem(layout, kind, support);
			if (!point) return item;
			const rect = canvas.getBoundingClientRect();
			const ray = toPointer({ clientX: rect.left + point.x, clientY: rect.top + point.y });
			const surface = spec(kind).surface;
			const spot = placeFor({ ...item, on: undefined, y: 0 }, ray, new Vector3());
			if (!spot) return item;
			const placed = { ...item, ...spot };
			if (surface === 'any' && spot.on) return { ...placed, on: spot.on };
			if (!placed.on) delete placed.on;
			return placed;
		},
		nudge(id, right, up) {
			const piece = pieces.get(id);
			if (!piece || piece.item.locked) return layout;
			const item = piece.item;
			const surface = spec(item.kind).surface;
			// Away from the camera and to its right, along the floor.
			const forward = controls.target.clone().sub(camera.position).setY(0);
			if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
			forward.normalize();
			const across = new Vector3(-forward.z, 0, forward.x);
			let next: Partial<PlacedItem>;
			if (surface === 'glass') {
				const pane = paneOf(layout, item);
				const along = pane === 'back' ? across.x : across.z;
				const placed = onPane(layout, item, pane, (pane === 'back' ? item.x : item.z) + right * along, item.y + up);
				next = { x: placed.x, y: placed.y, z: placed.z };
			} else {
				const offset = across.multiplyScalar(right).add(forward.multiplyScalar(up));
				if (surface === 'water') {
					const { x, z } = inside(layout, item.x + offset.x, item.z + offset.z);
					next = { x, y: water(), z };
				} else next = fitAt(item, item.x + offset.x, item.z + offset.z, { x: item.x, z: item.z });
			}
			layout = moveItem(layout, id, next);
			syncPieces(true);
			if (fish) fish.swimmer.setWorld(swimWorld());
			requestRender();
			return layout;
		},
		snapshot() {
			return new Promise((resolve) => {
				snapQueue.push(resolve);
				requestRender();
			});
		},
		thumbnail(kind) {
			return new Promise((resolve) => {
				thumbQueue.push({ kind, resolve });
				requestRender();
			});
		},
		resize(nextWidth, nextHeight) {
			if (!nextWidth || !nextHeight) return;
			width = nextWidth;
			height = nextHeight;
			renderer.setSize(width, height, false);
			camera.aspect = width / height;
			camera.updateProjectionMatrix();
			if (!turned && !flight) fly(view, true);
			requestRender();
		},
		setActive(next) {
			active = next;
			sync();
		},
		setReducedMotion(next) {
			reduced = next;
			controls.enableDamping = !next;
			sync();
		},
		dispose() {
			renderer.setAnimationLoop(null);
			if (pending) cancelAnimationFrame(pending);
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerup', onPointerUp);
			canvas.removeEventListener('pointercancel', onPointerUp);
			canvas.removeEventListener('pointerleave', onPointerLeave);
			controls.dispose();
			for (const piece of [...pieces.values()]) removePiece(piece);
			fish?.betta.dispose();
			tank.dispose();
			substrate.dispose();
			materials.dispose();
			ringGeometry.dispose();
			ringMaterial.dispose();
			hoverMaterial.dispose();
			knobTexture.dispose();
			knob.material.dispose();
			lockTexture.dispose();
			lockMark.material.dispose();
			brushGeometry.dispose();
			brush.material.dispose();
			environment.dispose();
			pmrem.dispose();
			renderer.dispose();
			// Browsers only allow a few WebGL contexts at a time; give this one back now.
			renderer.forceContextLoss();
		}
	};
}

/**
 * A piece's triangles in its own space, three corners each, from every mesh in it but the
 * instanced ones (bubbles), as its body is made from.
 */
function trianglesOf(root: Object3D): Float32Array {
	const corners: number[] = [];
	const corner = new Vector3();
	const visit = (object: Object3D, parent: Matrix4) => {
		object.updateMatrix();
		const matrix = parent.clone().multiply(object.matrix);
		if (object instanceof Mesh && !(object instanceof InstancedMesh)) {
			const position = object.geometry.getAttribute('position');
			const index = object.geometry.getIndex();
			const count = index ? index.count : position.count;
			for (let i = 0; i < count; i++) {
				corner.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
				corners.push(corner.x, corner.y, corner.z);
			}
		}
		for (const child of object.children) visit(child, matrix);
	};
	visit(root, new Matrix4());
	return new Float32Array(corners);
}

/** A white disc ringed in teal, with a mark drawn on it, as handles in the view are. */
function badgePicture(mark: (context: CanvasRenderingContext2D, size: number) => void): CanvasTexture {
	const size = 128;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const context = canvas.getContext('2d')!;
	context.beginPath();
	context.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
	context.fillStyle = '#ffffff';
	context.fill();
	context.lineWidth = 8;
	context.strokeStyle = ACCENT;
	context.stroke();
	mark(context, size);
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

/** The handle for turning a piece, with a turning arrow. */
function knobPicture(): CanvasTexture {
	return badgePicture((context, size) => {
		context.lineWidth = 9;
		context.lineCap = 'round';
		context.beginPath();
		context.arc(size / 2, size / 2, size * 0.22, -Math.PI * 0.85, Math.PI * 0.45);
		context.stroke();
		const tip = { x: size / 2 + Math.cos(Math.PI * 0.45) * size * 0.22, y: size / 2 + Math.sin(Math.PI * 0.45) * size * 0.22 };
		context.beginPath();
		context.moveTo(tip.x - 14, tip.y - 2);
		context.lineTo(tip.x + 2, tip.y + 4);
		context.lineTo(tip.x + 4, tip.y - 13);
		context.stroke();
	});
}

/** The mark on a locked piece, in place of the knob: a padlock. */
function lockPicture(): CanvasTexture {
	return badgePicture((context, size) => {
		const middle = size / 2;
		// The shackle, then the body with its keyhole.
		context.lineWidth = 8;
		context.lineCap = 'round';
		context.beginPath();
		context.moveTo(middle - 13, middle - 2);
		context.lineTo(middle - 13, middle - 12);
		context.arc(middle, middle - 12, 13, Math.PI, 0);
		context.lineTo(middle + 13, middle - 2);
		context.stroke();
		context.fillStyle = ACCENT;
		context.beginPath();
		context.roundRect(middle - 22, middle - 4, 44, 32, 6);
		context.fill();
		context.fillStyle = '#ffffff';
		context.beginPath();
		context.arc(middle, middle + 9, 4.5, 0, Math.PI * 2);
		context.fill();
		context.fillRect(middle - 2, middle + 10, 4, 9);
	});
}
