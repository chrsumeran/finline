import type { IconName } from '#lib/components/Icon.svelte';

/** The main sections: the bottom tab bar on phones, the sidebar on desktop. */
export const sections = [
	{ href: '/', label: 'Home', icon: 'home' },
	{ href: '/fish', label: 'Fish', icon: 'fish' },
	{ href: '/spawns', label: 'Spawns', icon: 'spawns' },
	{ href: '/logs', label: 'Logs', icon: 'logs' },
	{ href: '/settings', label: 'Settings', icon: 'settings' }
] as const satisfies readonly { href: string; label: string; icon: IconName }[];

/** A section stays active on its sub-pages, e.g. Fish on `/fish/123`. */
export function isActive(href: string, pathname: string): boolean {
	return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
