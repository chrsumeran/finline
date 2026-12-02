import type { OnNavigate } from '$app/navigation';

/*
 * Opening a fish: the photo you clicked (a fish card, a row in the list beside the page or a
 * tile on Home) grows into the profile's photo while the rest of the page cross-fades. The
 * timing is in layout.css, under ::view-transition-group(fish-photo).
 *
 * One page can show the same fish twice (its row in the list and its profile photo), and a view
 * transition gives up when two elements share a name. So the name goes on the clicked photo
 * only while the old page is captured, and on the profile photo only while the new one is.
 */

const NAME = 'fish-photo';

/** The link the last click landed on, since a navigation doesn't say what started it. */
let clicked: HTMLAnchorElement | null = null;

/** Starts remembering clicked links. Returns the function that stops it. */
export function rememberClicks(): () => void {
	const remember = (event: MouseEvent) => {
		clicked = event.target instanceof Element ? event.target.closest('a') : null;
	};
	document.addEventListener('click', remember, { capture: true });
	return () => document.removeEventListener('click', remember, { capture: true });
}

/** For `onNavigate`: when a click on a fish's photo opens that fish, runs the navigation inside a view transition. */
export function growPhoto(navigation: OnNavigate): Promise<void> | undefined {
	const link = clicked;
	clicked = null;
	if (
		!('startViewTransition' in document) ||
		navigation.type !== 'link' ||
		navigation.to?.route.id !== '/(app)/fish/[id]' ||
		!link ||
		link.href !== navigation.to.url.href
	) {
		return;
	}
	const photo = link.querySelector<HTMLElement>('[data-slot="fish-photo"]');
	if (!photo) return;

	photo.style.viewTransitionName = NAME;
	return new Promise((resolve) => {
		let hero: HTMLElement | null = null;
		const transition = document.startViewTransition(async () => {
			// The old page is captured by now.
			photo.style.viewTransitionName = '';
			resolve();
			await navigation.complete;
			hero = document.querySelector<HTMLElement>('[data-fish-hero]');
			if (hero) hero.style.viewTransitionName = NAME;
		});
		// A navigation that fails or is cancelled skips the transition; that's not an error here.
		const ignore = () => {};
		transition.ready.catch(ignore);
		transition.updateCallbackDone.catch(ignore);
		transition.finished.catch(ignore).finally(() => {
			if (hero) hero.style.viewTransitionName = '';
		});
	});
}
