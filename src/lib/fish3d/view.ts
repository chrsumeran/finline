import {
	NeutralToneMapping,
	DirectionalLight,
	PerspectiveCamera,
	PMREMGenerator,
	Scene,
	Vector3,
	WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BettaLook } from './look.js';
import { buildBetta, type Betta } from './model.js';

export type BettaView = {
	show(look: BettaLook): void;
	resize(width: number, height: number): void;
	/** Draws only while on screen. */
	setActive(active: boolean): void;
	/** Holds the fish still, turning only when dragged. */
	setReducedMotion(reduced: boolean): void;
	dispose(): void;
};

/** Seen from the side, a little in front and above. */
const VIEW = new Vector3(0.18, 0.12, 1).normalize();

/** A betta on a transparent canvas that turns when dragged. Throws when WebGL isn't available. */
export function createBettaView(canvas: HTMLCanvasElement): BettaView {
	const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	// Neutral keeps a red fish red, where filmic tone mapping washes it toward pink.
	renderer.toneMapping = NeutralToneMapping;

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
	camera.position.copy(VIEW);
	const controls = new OrbitControls(camera, canvas);
	controls.enableZoom = false;
	controls.enablePan = false;
	controls.enableDamping = true;
	controls.minPolarAngle = Math.PI * 0.3;
	controls.maxPolarAngle = Math.PI * 0.7;
	// Sideways drags turn the fish; up and down still scroll the page on a phone.
	canvas.style.touchAction = 'pan-y';

	let fish: Betta | undefined;
	let active = false;
	let reduced = false;

	const draw = () => renderer.render(scene, camera);
	const frame = (time: number) => {
		controls.update();
		fish?.pose(time / 1000);
		draw();
	};
	const sync = () => {
		const running = active && !reduced;
		renderer.setAnimationLoop(running ? frame : null);
		if (!running) fish?.pose(null);
		if (active && !running) draw();
	};
	// Without the loop, a drag draws each step itself.
	controls.addEventListener('change', () => {
		if (active && reduced) draw();
	});

	// Fits the fish in the frame, keeping whatever angle it was turned to.
	const fit = () => {
		if (!fish) return;
		const { size } = fish;
		const vertical = (camera.fov * Math.PI) / 360;
		const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
		const distance =
			Math.max(size.y / 2 / Math.tan(vertical), size.x / 2 / Math.tan(horizontal)) * 1.12 + size.z / 2;
		camera.position.sub(controls.target).setLength(distance).add(controls.target);
		camera.updateProjectionMatrix();
		controls.update();
	};

	return {
		show(look) {
			if (fish) {
				scene.remove(fish.group);
				fish.dispose();
			}
			fish = buildBetta(look);
			scene.add(fish.group);
			fit();
			sync();
		},
		resize(width, height) {
			if (!width || !height) return;
			renderer.setSize(width, height, false);
			camera.aspect = width / height;
			fit();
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
			fish?.dispose();
			environment.dispose();
			pmrem.dispose();
			renderer.dispose();
			// Browsers only allow a few WebGL contexts at a time; give this one back now.
			renderer.forceContextLoss();
		}
	};
}
