import { createCn } from 'cn/config';

/**
 * Joins class names and settles Tailwind conflicts, the later class winning (clsx plus
 * tailwind-merge). It knows the design's own theme names from src/routes/layout.css, so
 * `text-h2` counts as a font size rather than a text color, and `rounded-tile` or `shadow-card`
 * replace the radius or shadow before them. Add a name here when layout.css gains a font size,
 * radius, shadow, easing or animation.
 */
export const cn = createCn({
	extend: {
		theme: {
			text: ['display', 'h1', 'h2', 'h3', 'body', 'caption'],
			radius: ['tile', 'card'],
			shadow: ['card', 'float', 'sheet'],
			ease: ['water', 'drift'],
			animate: ['drift']
		}
	}
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends { child?: any } ? Omit<T, 'child'> : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends { children?: any } ? Omit<T, 'children'> : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };
