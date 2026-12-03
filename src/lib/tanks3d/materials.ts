import {
	Color,
	DoubleSide,
	MeshStandardMaterial,
	Vector3,
	type IUniform,
	type Material,
	type MeshStandardMaterialParameters,
	type WebGLProgramParametersWithUniforms
} from 'three';
import { chollaHoles } from './textures.js';

/**
 * What every material in the tank shares: the time, for swaying plants and moving light; where the
 * water's surface is; how strongly the light ripples (caustics) under it; and the water itself, as
 * a box, how murky it is per cm and its color, so the back of the tank looks further away.
 */
export type Waterworks = {
	uTime: IUniform<number>;
	uWater: IUniform<number>;
	uCaustics: IUniform<number>;
	uBoxMin: IUniform<Vector3>;
	uBoxMax: IUniform<Vector3>;
	uMurk: IUniform<number>;
	uTint: IUniform<Color>;
	/** How far leaves can reach before they lie against the glass: half the width, the rim, half the depth. */
	uGlass: IUniform<Vector3>;
};

export function createWaterworks(): Waterworks {
	return {
		uTime: { value: 0 },
		uWater: { value: 20 },
		uCaustics: { value: 1 },
		uBoxMin: { value: new Vector3(-20, 0, -10) },
		uBoxMax: { value: new Vector3(20, 20, 10) },
		uMurk: { value: 0.009 },
		uTint: { value: new Color('#a9c9c4') },
		uGlass: { value: new Vector3(1e4, 1e4, 1e4) }
	};
}

const NOISE = /* glsl */ `
	float tankHash(vec3 p) {
		p = fract(p * 0.3183099 + 0.1);
		p *= 17.0;
		return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
	}
	// Value noise, 0 to 1.
	float tankNoise(vec3 x) {
		vec3 i = floor(x);
		vec3 f = fract(x);
		f = f * f * (3.0 - 2.0 * f);
		return mix(
			mix(mix(tankHash(i), tankHash(i + vec3(1, 0, 0)), f.x), mix(tankHash(i + vec3(0, 1, 0)), tankHash(i + vec3(1, 1, 0)), f.x), f.y),
			mix(mix(tankHash(i + vec3(0, 0, 1)), tankHash(i + vec3(1, 0, 1)), f.x), mix(tankHash(i + vec3(0, 1, 1)), tankHash(i + vec3(1, 1, 1)), f.x), f.y),
			f.z
		);
	}
	vec2 tankHash2(vec2 p) {
		p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
		return fract(sin(p) * 43758.5453);
	}
	// How far a point is from the edges between drifting cells: 0 on an edge.
	float tankCellEdge(vec2 p, float t) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		float d1 = 8.0;
		float d2 = 8.0;
		for (int y = -1; y <= 1; y++) {
			for (int x = -1; x <= 1; x++) {
				vec2 g = vec2(float(x), float(y));
				vec2 o = 0.5 + 0.42 * sin(t + 6.2831 * tankHash2(i + g));
				vec2 r = g + o - f;
				float d = dot(r, r);
				if (d < d1) {
					d2 = d1;
					d1 = d;
				} else if (d < d2) {
					d2 = d;
				}
			}
		}
		return sqrt(d2) - sqrt(d1);
	}
	// Light focused by the rippling surface into a slowly drifting net of bright lines. The net is
	// bent, so its lines curve as light through waves does, rather than meeting at straight edges
	// that read as cracks on pale sand.
	float tankCaustics(vec2 p, float t) {
		p += 0.24 * sin(p.yx * 2.3 + vec2(t * 0.37, t * 0.29));
		float a = tankCellEdge(p, t * 0.55);
		float b = tankCellEdge(p * 1.7 + 3.7, t * 0.8 + 1.3);
		float edge = min(a, b * 1.25);
		return pow(1.0 - smoothstep(0.0, 0.12, edge), 2.2);
	}
`;

/** Options a material is drawn with, as shader defines, so each mix gets its own program. */
export type Effects = {
	/** Sways with the water, by the vertex attribute `sway` (cm at the tip). */
	sway?: boolean;
	/** Rippling light from the surface. */
	caustics?: boolean;
	/** Fine bumps, from noise: how many per cm, and how deep. */
	detail?: { scale: number; strength: number };
	/** Seen through water: hazier the further the view passes through it. On unless turned off. */
	murk?: boolean;
	/** Soft, as leaves are: where they reach the glass or the rim they lie against it. */
	press?: boolean;
};

const patch = (shader: WebGLProgramParametersWithUniforms, material: Material) => {
	const { waterworks, detail } = material.userData as { waterworks: Waterworks; detail?: Effects['detail'] };
	shader.uniforms.uTime = waterworks.uTime;
	shader.uniforms.uWater = waterworks.uWater;
	shader.uniforms.uCaustics = waterworks.uCaustics;
	shader.uniforms.uBoxMin = waterworks.uBoxMin;
	shader.uniforms.uBoxMax = waterworks.uBoxMax;
	shader.uniforms.uMurk = waterworks.uMurk;
	shader.uniforms.uTint = waterworks.uTint;
	shader.uniforms.uGlass = waterworks.uGlass;
	shader.uniforms.uDetail = { value: detail ? [detail.scale, detail.strength] : [0, 0] };

	shader.vertexShader = shader.vertexShader
		.replace(
			'#include <common>',
			/* glsl */ `#include <common>
			uniform float uTime;
			uniform vec3 uGlass;
			varying vec3 vTankWorld;
			varying vec3 vTankLocal;
			#ifdef TANK_SWAY
				attribute float sway;
			#endif`
		)
		.replace(
			'#include <begin_vertex>',
			/* glsl */ `#include <begin_vertex>
			vTankLocal = position;
			#ifdef TANK_SWAY
				vec4 swayOrigin = vec4(0.0, 0.0, 0.0, 1.0);
				#ifdef USE_INSTANCING
					swayOrigin = instanceMatrix * swayOrigin;
				#endif
				swayOrigin = modelMatrix * swayOrigin;
				float swayPhase = swayOrigin.x * 0.11 + swayOrigin.z * 0.07;
				float swayTime = uTime * 0.85 + swayPhase;
				transformed.x += sway * sin(swayTime + transformed.y * 0.07);
				transformed.z += sway * 0.6 * cos(swayTime * 0.77 + transformed.y * 0.05 + 1.3);
			#endif`
		)
		.replace(
			'#include <project_vertex>',
			/* glsl */ `#ifdef TANK_PRESS
				{
					// Where a leaf reaches past the glass or the rim, it bends to lie flat against it, as
					// leaves pressed to the glass of a real tank do, rather than passing through.
					mat4 toTank = modelMatrix;
					#ifdef USE_INSTANCING
						toTank = modelMatrix * instanceMatrix;
					#endif
					vec4 inTank = toTank * vec4(transformed, 1.0);
					vec3 pressed = vec3(
						clamp(inTank.x, -uGlass.x, uGlass.x),
						min(inTank.y, uGlass.y),
						clamp(inTank.z, -uGlass.z, uGlass.z)
					);
					if (pressed != inTank.xyz) transformed = (inverse(toTank) * vec4(pressed, 1.0)).xyz;
				}
			#endif
			#include <project_vertex>
			vec4 tankWorld = vec4(transformed, 1.0);
			#ifdef USE_INSTANCING
				tankWorld = instanceMatrix * tankWorld;
			#endif
			vTankWorld = (modelMatrix * tankWorld).xyz;`
		);

	shader.fragmentShader = shader.fragmentShader
		.replace(
			'#include <common>',
			/* glsl */ `#include <common>
			uniform float uTime;
			uniform float uWater;
			uniform float uCaustics;
			uniform vec2 uDetail;
			uniform vec3 uBoxMin;
			uniform vec3 uBoxMax;
			uniform float uMurk;
			uniform vec3 uTint;
			varying vec3 vTankWorld;
			varying vec3 vTankLocal;
			${NOISE}`
		)
		.replace(
			'#include <normal_fragment_maps>',
			/* glsl */ `#include <normal_fragment_maps>
			#ifdef TANK_DETAIL
				{
					// Bumps from noise, in the piece's own space so they move with it (Mikkelsen's
					// screen-space bump mapping, as three.js does for bump maps).
					vec3 q = vTankLocal * uDetail.x;
					float h = tankNoise(q) + 0.5 * tankNoise(q * 2.3 + 7.1) + 0.25 * tankNoise(q * 5.1 + 3.3);
					vec3 sigmaX = dFdx(-vViewPosition);
					vec3 sigmaY = dFdy(-vViewPosition);
					vec3 r1 = cross(sigmaY, normal);
					vec3 r2 = cross(normal, sigmaX);
					float det = dot(sigmaX, r1);
					vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
					normal = normalize(abs(det) * normal - grad * uDetail.y);
				}
			#endif`
		)
		.replace(
			'#include <lights_fragment_end>',
			/* glsl */ `#include <lights_fragment_end>
			#ifdef TANK_CAUSTICS
				{
					float under = smoothstep(0.0, 1.5, uWater - vTankWorld.y);
					vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
					float facing = clamp(dot(normal, upView), 0.0, 1.0);
					float light = tankCaustics(vTankWorld.xz * 0.15, uTime);
					reflectedLight.directDiffuse *= 1.0 + uCaustics * under * (0.3 + 0.7 * facing) * (1.5 * light - 0.18);
				}
			#endif`
		)
		.replace(
			'#include <opaque_fragment>',
			/* glsl */ `#include <opaque_fragment>
			#ifdef TANK_MURK
				{
					// How far the view passes through water on its way from here to the camera: where the
					// line toward it enters and leaves the water's box.
					vec3 toEye = cameraPosition - vTankWorld;
					float distance = length(toEye);
					vec3 dir = toEye / distance;
					vec3 safe = vec3(
						abs(dir.x) < 1e-4 ? 1e-4 : dir.x,
						abs(dir.y) < 1e-4 ? 1e-4 : dir.y,
						abs(dir.z) < 1e-4 ? 1e-4 : dir.z
					);
					vec3 t1 = (uBoxMin - vTankWorld) / safe;
					vec3 t2 = (uBoxMax - vTankWorld) / safe;
					vec3 nearT = min(t1, t2);
					vec3 farT = max(t1, t2);
					float enter = max(max(nearT.x, nearT.y), max(nearT.z, 0.0));
					float leave = min(min(farT.x, farT.y), min(farT.z, distance));
					float through = clamp(leave - enter, 0.0, 500.0);
					gl_FragColor.rgb = mix(gl_FragColor.rgb, uTint, 1.0 - exp(-through * uMurk));
				}
			#endif`
		);
};

/** A standard material with the tank's effects worked into its shaders. */
export function tankMaterial(
	waterworks: Waterworks,
	parameters: MeshStandardMaterialParameters,
	effects: Effects = { caustics: true }
): MeshStandardMaterial {
	const material = new MeshStandardMaterial(parameters);
	material.userData = { waterworks, detail: effects.detail };
	material.defines = {
		...(effects.murk !== false ? { TANK_MURK: '' } : {}),
		...(effects.sway ? { TANK_SWAY: '' } : {}),
		...(effects.press ? { TANK_PRESS: '' } : {}),
		...(effects.caustics ? { TANK_CAUSTICS: '' } : {}),
		...(effects.detail ? { TANK_DETAIL: '' } : {})
	};
	// The same source for every material, so programs are told apart by their defines alone.
	material.onBeforeCompile = (shader) => patch(shader, material);
	return material;
}

export type MaterialKey =
	| 'stone'
	| 'stoneRough'
	| 'stoneSmooth'
	| 'wood'
	| 'woodSmooth'
	| 'leaf'
	| 'leafGloss'
	| 'stem'
	| 'moss'
	| 'floater'
	| 'plastic'
	| 'rubber'
	| 'sponge'
	| 'coconut'
	| 'clear'
	| 'cholla';

/** Every material the pieces use, made once per scene and shared by all of them. */
export type Materials = Record<MaterialKey, MeshStandardMaterial> & { dispose(): void };

export function createMaterials(waterworks: Waterworks): Materials {
	const make = (parameters: MeshStandardMaterialParameters, effects?: Effects) =>
		tankMaterial(waterworks, parameters, { caustics: true, ...effects });
	const holes = chollaHoles();
	holes.repeat.set(2, 1);
	const materials = {
		stone: make({ vertexColors: true, roughness: 0.9 }, { detail: { scale: 1.6, strength: 0.9 } }),
		stoneRough: make({ vertexColors: true, roughness: 0.96 }, { detail: { scale: 3.2, strength: 1.4 } }),
		stoneSmooth: make({ vertexColors: true, roughness: 0.62 }, { detail: { scale: 1.2, strength: 0.25 } }),
		wood: make({ vertexColors: true, roughness: 0.86 }, { detail: { scale: 2.2, strength: 0.8 } }),
		woodSmooth: make({ vertexColors: true, roughness: 0.6 }, { detail: { scale: 1.4, strength: 0.35 } }),
		leaf: make({ vertexColors: true, roughness: 0.62, side: DoubleSide }, { sway: true, press: true }),
		leafGloss: make({ vertexColors: true, roughness: 0.32, side: DoubleSide }, { sway: true, press: true }),
		stem: make({ vertexColors: true, roughness: 0.7 }, { sway: true, press: true }),
		moss: make({ vertexColors: true, roughness: 0.92, side: DoubleSide }, { sway: true, press: true }),
		floater: make({ vertexColors: true, roughness: 0.38, side: DoubleSide }, { press: true }),
		plastic: make({ vertexColors: true, roughness: 0.42 }),
		rubber: make({ vertexColors: true, roughness: 0.55, transparent: true, opacity: 0.82 }),
		sponge: make({ vertexColors: true, roughness: 1 }, { detail: { scale: 4, strength: 2.2 } }),
		coconut: make({ vertexColors: true, roughness: 0.88, side: DoubleSide }, { detail: { scale: 2.6, strength: 1.1 } }),
		// A heater's glass: mostly reflections.
		clear: make(
			{ vertexColors: true, roughness: 0.06, transparent: true, opacity: 0.3, depthWrite: false },
			{ caustics: false }
		),
		// Cholla: a hollow skeleton, seen through its holes.
		cholla: make(
			{ vertexColors: true, roughness: 0.92, side: DoubleSide, alphaMap: holes, alphaTest: 0.5 },
			{ detail: { scale: 2.4, strength: 0.9 } }
		)
	};
	return {
		...materials,
		dispose() {
			for (const material of Object.values(materials)) material.dispose();
			holes.dispose();
		}
	};
}
