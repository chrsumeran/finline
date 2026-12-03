import {
	DirectionalLight,
	Group,
	NeutralToneMapping,
	PerspectiveCamera,
	PMREMGenerator,
	Scene,
	Vector3,
	WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dancePose, REACH, restingPose, type DancePose } from './dance.js';
import type { BettaLook } from './look.js';
import { buildBetta, type Betta } from './model.js';

/** What every 3D view does, whatever it shows. */
export type View = {
	resize(width: number, height: number): void;
	/** Draws only while on screen. */
	setActive(active: boolean): void;
	/** Holds the fish still, turning only when dragged. */
	setReducedMotion(reduced: boolean): void;
	dispose(): void;
};

export type BettaView = View & { show(look: BettaLook): void };
export type PairView = View & { show(male: BettaLook, female: BettaLook): void };

type Stage = {
	scene: Scene;
	camera: PerspectiveCamera;
	controls: OrbitControls;
	/** Starts or stops drawing, as the view comes on screen or motion is reduced. */
	sync(): void;
	view: View;
};

/**
 * A transparent canvas with soft studio light that turns when dragged. Throws when WebGL isn't
 * available. `animate` moves things each frame, `rest` holds them still, and `fit` frames them.
 */
function createStage(
	canvas: HTMLCanvasElement,
	options: {
		from: Vector3;
		polar: [number, number];
		animate(time: number): void;
		rest(): void;
		fit(): void;
		dispose(): void;
	}
): Stage {
	const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	// Neutral keeps a red fish red, where filmic tone mapping washes it toward pink.
	renderer.toneMapping = NeutralToneMapping;
	try {
		return setUpStage(canvas, renderer, options);
	} catch (error) {
		// Browsers only allow a few WebGL contexts at a time; don't hold on to this one.
		renderer.dispose();
		renderer.forceContextLoss();
		throw error;
	}
}

function setUpStage(
	canvas: HTMLCanvasElement,
	renderer: WebGLRenderer,
	options: Parameters<typeof createStage>[1]
): Stage {
	// Soft studio light to reflect, a key light for shape and a cool rim from behind.
	const scene = new Scene();
	const pmrem = new PMREMGenerator(renderer);
	const room = new RoomEnvironment();
	const environment = pmrem.fromScene(room, 0.04).texture;
	room.dispose();
	scene.environment = environment;
	scene.environmentIntensity = 0.55;
	const key = new DirectionalLight('#ffffff', 1.6);
	key.position.set(2, 4, 5);
	const rim = new DirectionalLight('#d8ecff', 1.1);
	rim.position.set(-4, 2, -3);
	scene.add(key, rim);

	const camera = new PerspectiveCamera(28, 1, 0.1, 100);
	camera.position.copy(options.from);
	const controls = new OrbitControls(camera, canvas);
	controls.enableZoom = false;
	controls.enablePan = false;
	controls.enableDamping = true;
	controls.minPolarAngle = Math.PI * options.polar[0];
	controls.maxPolarAngle = Math.PI * options.polar[1];
	// Sideways drags turn the view; up and down still scroll the page on a phone.
	canvas.style.touchAction = 'pan-y';

	let active = false;
	let reduced = false;

	const draw = () => renderer.render(scene, camera);
	const frame = (time: number) => {
		controls.update();
		options.animate(time / 1000);
		draw();
	};
	const sync = () => {
		const running = active && !reduced;
		renderer.setAnimationLoop(running ? frame : null);
		if (!running) options.rest();
		if (active && !running) draw();
	};
	// Without the loop, a drag draws each step itself.
	controls.addEventListener('change', () => {
		if (active && reduced) draw();
	});

	return {
		scene,
		camera,
		controls,
		sync,
		view: {
			resize(width, height) {
				if (!width || !height) return;
				renderer.setSize(width, height, false);
				camera.aspect = width / height;
				options.fit();
				if (active && reduced) draw();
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
				controls.dispose();
				options.dispose();
				environment.dispose();
				pmrem.dispose();
				renderer.dispose();
				// Browsers only allow a few WebGL contexts at a time; give this one back now.
				renderer.forceContextLoss();
			}
		}
	};
}

/** Moves the camera to `distance` from what it looks at, keeping whatever angle it was turned to. */
function placeCamera(stage: Stage, distance: number) {
	const { camera, controls } = stage;
	camera.position.sub(controls.target).setLength(distance).add(controls.target);
	camera.updateProjectionMatrix();
	controls.update();
}

/** The angles the camera sees, half of each: up and down, and side to side. */
function halfAngles(camera: PerspectiveCamera) {
	const vertical = (camera.fov * Math.PI) / 360;
	return { vertical, horizontal: Math.atan(Math.tan(vertical) * camera.aspect) };
}

/** One betta, seen from the side, a little in front and above. */
export function createBettaView(canvas: HTMLCanvasElement): BettaView {
	let fish: Betta | undefined;
	let shown = '';
	const stage: Stage = createStage(canvas, {
		from: new Vector3(0.18, 0.12, 1).normalize(),
		polar: [0.3, 0.7],
		animate: (time) => fish?.pose(time),
		rest: () => fish?.pose(null),
		fit: () => fit(),
		dispose: () => fish?.dispose()
	});

	// Fits the fish in the frame.
	const fit = () => {
		if (!fish) return;
		const { size } = fish;
		const { vertical, horizontal } = halfAngles(stage.camera);
		placeCamera(
			stage,
			Math.max(size.y / 2 / Math.tan(vertical), size.x / 2 / Math.tan(horizontal)) * 1.12 + size.z / 2
		);
	};

	return {
		...stage.view,
		show(look) {
			// Reloaded page data brings the same fish again; building it anew would only stutter.
			const key = JSON.stringify(look);
			if (key === shown) return;
			shown = key;
			if (fish) {
				stage.scene.remove(fish.group);
				fish.dispose();
			}
			fish = buildBetta(look);
			stage.scene.add(fish.group);
			fit();
			stage.sync();
		}
	};
}

/** The female is a little smaller than the male. */
const FEMALE_SIZE = 0.88;

/**
 * A pair circling each other, seen from above at about 40°, so that when one passes in front of
 * the other it passes below it on screen rather than over it. The male swims with his fins flared;
 * the female holds hers a little folded.
 */
export function createPairView(canvas: HTMLCanvasElement): PairView {
	let swimmers: { fish: Betta; holder: Group; close: number }[] = [];
	let shown = '';
	const place = (pose: (which: 0 | 1) => DancePose, time: number | null) => {
		swimmers.forEach((swimmer, which) => {
			const { position, yaw, pitch, roll, curve } = pose(which as 0 | 1);
			swimmer.holder.position.set(...position);
			swimmer.holder.rotation.set(roll, yaw, pitch, 'YXZ');
			swimmer.fish.pose(time, { hover: false, close: swimmer.close, curve });
		});
	};
	const stage: Stage = createStage(canvas, {
		from: new Vector3(0, Math.sin(0.7), Math.cos(0.7)),
		// Not so low that the pair line up, one over the other.
		polar: [0.2, 0.36],
		animate: (time) => place((which) => dancePose(time, which), time),
		rest: () => place(restingPose, null),
		fit: () => fit(),
		dispose: () => clear()
	});

	// Fits the whole circle. At its left and right a fish heads toward or away from the camera, so
	// it needs only its width to spare there; above and below, its height.
	const fit = () => {
		const { camera, controls } = stage;
		const elevation = Math.asin(
			Math.min(1, Math.max(0, camera.position.clone().sub(controls.target).normalize().y))
		);
		const across = REACH + 0.75;
		// The near side of the circle is closer, so it looks bigger: more room below.
		const up = REACH * Math.sin(elevation) + 1.45;
		const { vertical, horizontal } = halfAngles(camera);
		placeCamera(
			stage,
			Math.max(across / Math.tan(horizontal), up / Math.tan(vertical)) + REACH * Math.cos(elevation) * 0.35
		);
	};

	const clear = () => {
		for (const swimmer of swimmers) {
			stage.scene.remove(swimmer.holder);
			swimmer.fish.dispose();
		}
		swimmers = [];
	};

	return {
		...stage.view,
		show(male, female) {
			// Reloaded page data brings the same pair again; building them anew would only stutter.
			const key = JSON.stringify([male, female]);
			if (key === shown) return;
			shown = key;
			clear();
			swimmers = [
				{ look: male, size: 1, close: 0 },
				{ look: female, size: FEMALE_SIZE, close: 0.25 }
			].map(({ look, size, close }) => {
				const fish = buildBetta(look);
				const holder = new Group();
				holder.scale.setScalar(size);
				holder.add(fish.group);
				stage.scene.add(holder);
				return { fish, holder, close };
			});
			fit();
			stage.sync();
		}
	};
}
