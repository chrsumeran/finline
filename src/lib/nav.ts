import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
import EggIcon from 'phosphor-svelte/lib/EggIcon';
import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
import GearSixIcon from 'phosphor-svelte/lib/GearSixIcon';
import HouseIcon from 'phosphor-svelte/lib/HouseIcon';
import PlantIcon from 'phosphor-svelte/lib/PlantIcon';

/**
 * `panel`: from 1024px the sidebar lists the section's fish or spawns beside its pages.
 * `loading`: what a slow page in the section says while the betta swims.
 */
export type Section = { href: string; label: string; icon: typeof HouseIcon; loading: string; panel?: boolean };

/** The main sections: at the top of the sidebar's rail, and the tab bar on phones. */
export const mainSections: Section[] = [
	{ href: '/', label: 'Home', icon: HouseIcon, loading: 'Loading Home' },
	{ href: '/fish', label: 'Fish', icon: FishIcon, loading: 'Loading your fish', panel: true },
	{ href: '/spawns', label: 'Spawns', icon: EggIcon, loading: 'Loading your spawns', panel: true },
	{ href: '/logs', label: 'Logs', icon: ClipboardTextIcon, loading: 'Loading your care log' },
	{ href: '/tanks', label: 'Tanks', icon: PlantIcon, loading: 'Loading your tanks' }
];

/** Sits at the bottom of the sidebar's rail. On phones it opens from a button on Home. */
export const settingsSection: Section = {
	href: '/settings',
	label: 'Settings',
	icon: GearSixIcon,
	loading: 'Loading settings'
};

/** Every section, for the breadcrumb and the loading message. */
export const sections: Section[] = [...mainSections, settingsSection];

/** A section stays active on its sub-pages, e.g. Fish on `/fish/123`. */
export function isActive(href: string, pathname: string): boolean {
	return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

/** The section a page belongs to, for the breadcrumb above it. */
export function currentSection(pathname: string): Section | undefined {
	return sections.find((section) => isActive(section.href, pathname));
}
