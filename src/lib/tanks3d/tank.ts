import {
	BackSide,
	BoxGeometry,
	BufferAttribute,
	Color,
	DoubleSide,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PlaneGeometry,
	type BufferGeometry,
	type Material
} from 'three';
import { spec } from '#lib/tanks/catalog.js';
import { GLASS, innerSize, waterLevel, type TankLayout } from '#lib/tanks/layout.js';
import { tankMaterial, type Waterworks } from './materials.js';
import { contactShadow } from './textures.js';

/** The water's color, seen through it, clear and tinted amber by wood's tannins. */
const CLEAR = new Color('#a9c9c4');
const TANNINS = new Color('#c2ad7d');

export type TankShell = {
	group: Group;
	/** The water's surface, which floating plants are dragged across. */
	surface: Mesh;
	update(layout: TankLayout): void;
	dispose(): void;
};

/**
 * The aquarium around the scape: a rimless glass box with green-tinted edges and silicone seams, the
 * water's rippling surface and its bright line on the glass, a backdrop, a glass lid, and a soft
 * shadow under it all. Units are cm; the inner floor's middle is the origin.
 */
export function createTank(waterworks: Waterworks): TankShell {
	const group = new Group();
	const geometries: BufferGeometry[] = [];
	const materials: Material[] = [];
	const own = <T extends Material>(material: T) => (materials.push(material), material);

	// Glass: faint faces that mostly reflect, and edges that show the glass's thickness.
	const face = own(
		new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.03, depthWrite: false })
	);
	const edge = own(
		new MeshStandardMaterial({ color: '#9fd3c9', transparent: true, opacity: 0.6, roughness: 0.15, depthWrite: false })
	);
	const seamMaterial = own(new MeshBasicMaterial({ color: '#1f2524', transparent: true, opacity: 0.28, depthWrite: false }));

	// The surface, rippling, and silver from below where it reflects the tank back.
	const surfaceMaterial = own(
		new MeshStandardMaterial({
			color: '#e4f3f2',
			transparent: true,
			opacity: 0.2,
			roughness: 0.04,
			side: DoubleSide,
			depthWrite: false
		})
	);
	surfaceMaterial.onBeforeCompile = (shader) => {
		shader.uniforms.uTime = waterworks.uTime;
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec2 vWaterXZ;')
			.replace('#include <project_vertex>', '#include <project_vertex>\nvWaterXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec2 vWaterXZ;')
			.replace(
				'#include <normal_fragment_maps>',
				/* glsl */ `#include <normal_fragment_maps>
				{
					// A few crossing ripples, their slopes tilting the surface's normal.
					vec2 p = vWaterXZ;
					float t = uTime;
					vec2 slope = vec2(0.0);
					slope += 0.030 * vec2(0.9, 0.4) * cos(dot(p, vec2(0.9, 0.4)) * 0.9 + t * 1.3);
					slope += 0.022 * vec2(-0.5, 0.85) * cos(dot(p, vec2(-0.5, 0.85)) * 1.4 + t * 1.7);
					slope += 0.014 * vec2(0.2, -1.0) * cos(dot(p, vec2(0.2, -1.0)) * 2.3 + t * 2.1);
					slope += 0.010 * vec2(-0.8, -0.6) * cos(dot(p, vec2(-0.8, -0.6)) * 3.1 + t * 2.6);
					vec3 world = normalize(vec3(-slope.x, 1.0, -slope.y));
					normal = normalize((viewMatrix * vec4(world, 0.0)).xyz) * faceDirection;
				}`
			)
			.replace(
				'#include <alphamap_fragment>',
				'#include <alphamap_fragment>\ndiffuseColor.a *= gl_FrontFacing ? 1.0 : 2.6;'
			);
	};

	const surface = new Mesh(new PlaneGeometry(1, 1), surfaceMaterial);
	surface.rotation.x = -Math.PI / 2;
	surface.renderOrder = 2;
	surface.name = 'surface';
	geometries.push(surface.geometry);

	// The water's body, faintly tinted, seen through the glass.
	const bodyMaterial = own(
		new MeshBasicMaterial({ color: '#7fb3ad', transparent: true, opacity: 0.07, side: BackSide, depthWrite: false })
	);
	const body = new Mesh(new BoxGeometry(1, 1, 1), bodyMaterial);
	geometries.push(body.geometry);

	// Where the water meets the glass, it creeps up into a bright line.
	const meniscusMaterial = own(
		new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide })
	);

	const backdropMaterial = tankMaterial(
		waterworks,
		{ vertexColors: true, roughness: 1, emissive: new Color('#dfe7e8'), emissiveIntensity: 0.6 },
		{ caustics: false }
	);
	materials.push(backdropMaterial);
	const backdrop = new Mesh(gradientPlane(), backdropMaterial);
	geometries.push(backdrop.geometry);

	const shadowTexture = contactShadow();
	const shadowMaterial = own(new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
	const shadow = new Mesh(new PlaneGeometry(1, 1), shadowMaterial);
	shadow.rotation.x = -Math.PI / 2;
	geometries.push(shadow.geometry);
	const matMaterial = own(new MeshStandardMaterial({ color: '#161718', roughness: 0.9 }));

	group.add(surface, body, backdrop, shadow);
	let built: Mesh[] = [];
	const meniscus: Mesh[] = [];
	let key = '';

	const rebuild = (layout: TankLayout) => {
		for (const mesh of built) {
			group.remove(mesh);
			mesh.geometry.dispose();
		}
		built = [];
		const { width: W, depth: D, height: H } = layout.size;
		const inner = innerSize(layout.size);
		const top = inner.height;
		const add = (geometry: BufferGeometry, material: Material | Material[], x: number, y: number, z: number) => {
			const mesh = new Mesh(geometry, material);
			mesh.position.set(x, y, z);
			group.add(mesh);
			built.push(mesh);
			return mesh;
		};
		// BoxGeometry's faces, in order: +x, -x, +y, -y, +z, -z.
		const pane = (w: number, h: number, d: number, thin: 'x' | 'y' | 'z', x: number, y: number, z: number) => {
			const faces = ['x', 'x', 'y', 'y', 'z', 'z'].map((axis) => (axis === thin ? face : edge));
			const mesh = add(new BoxGeometry(w, h, d), faces, x, y, z);
			mesh.renderOrder = 3;
			return mesh;
		};
		const middle = (top - GLASS) / 2;
		pane(W, H, GLASS, 'z', 0, middle, D / 2 - GLASS / 2);
		pane(W, H, GLASS, 'z', 0, middle, -D / 2 + GLASS / 2);
		pane(GLASS, H, D - 2 * GLASS, 'x', -W / 2 + GLASS / 2, middle, 0);
		pane(GLASS, H, D - 2 * GLASS, 'x', W / 2 - GLASS / 2, middle, 0);
		pane(W - 2 * GLASS, GLASS, D - 2 * GLASS, 'y', 0, -GLASS / 2, 0);

		// Silicone along the inside corners.
		const seam = 0.35;
		for (const sx of [-1, 1]) {
			for (const sz of [-1, 1]) {
				add(new BoxGeometry(seam, top, seam), seamMaterial, sx * (inner.width / 2 - seam / 2), top / 2, sz * (inner.depth / 2 - seam / 2));
			}
		}
		for (const sz of [-1, 1]) add(new BoxGeometry(inner.width, seam, seam), seamMaterial, 0, seam / 2, sz * (inner.depth / 2 - seam / 2));
		for (const sx of [-1, 1]) add(new BoxGeometry(seam, seam, inner.depth), seamMaterial, sx * (inner.width / 2 - seam / 2), seam / 2, 0);

		// A glass lid resting just inside the rim.
		if (layout.lid) {
			const lid = pane(inner.width - 0.6, 0.4, inner.depth - 0.6, 'y', 0, top - 0.6, 0);
			lid.name = 'lid';
		}

		// The leveling mat under the tank, and the shadow it casts.
		add(new BoxGeometry(W + 0.4, 0.6, D + 0.4), matMaterial, 0, -GLASS - 0.3, 0);
	};

	return {
		group,
		surface,
		update(layout) {
			const inner = innerSize(layout.size);
			const water = waterLevel(layout.size);
			const next = `${layout.size.width}:${layout.size.depth}:${layout.size.height}:${layout.lid}`;
			if (next !== key) {
				key = next;
				rebuild(layout);
				surface.scale.set(inner.width, inner.depth, 1);
				body.scale.set(inner.width - 0.04, water, inner.depth - 0.04);
				body.position.y = water / 2;
				shadow.scale.set(layout.size.width * 1.35, layout.size.depth * 2.2, 1);
				shadow.position.y = -GLASS - 0.62;
				// The meniscus around the four walls.
				for (const line of meniscus.splice(0)) {
					group.remove(line);
					line.geometry.dispose();
				}
				const strip = 0.22;
				const lines: [number, number, number, number, number][] = [
					[inner.width, 0, water + strip / 2, inner.depth / 2 - 0.02, 0],
					[inner.width, 0, water + strip / 2, -inner.depth / 2 + 0.02, 0],
					[inner.depth, -inner.width / 2 + 0.02, water + strip / 2, 0, Math.PI / 2],
					[inner.depth, inner.width / 2 - 0.02, water + strip / 2, 0, Math.PI / 2]
				];
				for (const [length, x, y, z, turn] of lines) {
					const line = new Mesh(new PlaneGeometry(length, strip), meniscusMaterial);
					line.position.set(x, y, z);
					line.rotation.y = turn;
					line.renderOrder = 4;
					group.add(line);
					meniscus.push(line);
				}
			}
			surface.position.y = water;
			for (const line of meniscus) line.position.y = water + 0.11;

			// The backdrop: a film on the back glass, outside it.
			backdrop.visible = layout.backdrop !== 'none';
			backdrop.scale.set(layout.size.width - 0.2, layout.size.height - 0.2, 1);
			backdrop.position.set(0, (inner.height - GLASS) / 2, -layout.size.depth / 2 - 0.05);
			const black = layout.backdrop === 'black';
			backdropMaterial.emissiveIntensity = black ? 0 : 0.6;
			backdropMaterial.color.set(black ? '#0d0f10' : '#ffffff');
			backdropMaterial.roughness = black ? 0.55 : 1;

			// The water box, for its tint, and the surface, for the light rippling under it.
			const tinted = layout.items.some((item) => spec(item.kind).betta?.tannins);
			waterworks.uWater.value = water;
			waterworks.uBoxMin.value.set(-inner.width / 2, 0, -inner.depth / 2);
			waterworks.uBoxMax.value.set(inner.width / 2, water, inner.depth / 2);
			waterworks.uTint.value.copy(tinted ? CLEAR.clone().lerp(TANNINS, 0.55) : CLEAR);
			waterworks.uMurk.value = tinted ? 0.012 : 0.009;
		},
		dispose() {
			for (const mesh of [...built, ...meniscus]) mesh.geometry.dispose();
			for (const geometry of geometries) geometry.dispose();
			for (const material of materials) material.dispose();
			shadowTexture.dispose();
		}
	};
}

/** A unit plane, lit a little brighter at the top, as a backlit film is. */
function gradientPlane(): BufferGeometry {
	const geometry = new PlaneGeometry(1, 1, 1, 8);
	const position = geometry.getAttribute('position');
	const colors = new Float32Array(position.count * 3);
	for (let i = 0; i < position.count; i++) {
		const shade = 0.86 + 0.14 * (position.getY(i) + 0.5);
		colors.set([shade, shade, shade], i * 3);
	}
	geometry.setAttribute('color', new BufferAttribute(colors, 3));
	return geometry;
}
