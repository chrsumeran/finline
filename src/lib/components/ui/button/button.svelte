<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";
	import { cn, type WithElementRef } from "#lib/utils.js";
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";

	// Planted tank buttons: chunky 54px pebbles in Nunito Black that press in a little. Focus shows
	// the app's own ring (layout.css), so there are no focus styles here. Icons keep their own size.
	export const buttonVariants = tv({
		base: "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 text-center font-black transition-[background-color,color,box-shadow,scale,opacity] duration-200 ease-water select-none active:scale-[.98] disabled:pointer-events-none disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0",
		variants: {
			variant: {
				default: "bg-primary text-primary-foreground hover:bg-[color-mix(in_oklab,var(--primary)_86%,var(--foreground))]",
				outline: "bg-card text-foreground inset-ring-[1.5px] inset-ring-input hover:inset-ring-2 hover:inset-ring-primary aria-expanded:inset-ring-2 aria-expanded:inset-ring-primary",
				secondary: "bg-secondary text-secondary-foreground hover:inset-ring-2 hover:inset-ring-primary/40 aria-expanded:inset-ring-2 aria-expanded:inset-ring-primary/40",
				ghost: "text-primary hover:bg-primary-soft aria-expanded:bg-primary-soft",
				destructive: "bg-destructive-soft text-destructive hover:inset-ring-2 hover:inset-ring-destructive/40",
				link: "text-primary underline-offset-4 hover:underline",
			},
			size: {
				default: "min-h-13.5 rounded-lg px-5.5 text-[17px]/6",
				xs: "min-h-8 gap-1 rounded-sm px-2.5 text-xs/4",
				sm: "min-h-11 gap-1.5 rounded-tile px-4 text-sm/5",
				lg: "min-h-15 rounded-xl px-7 text-lg/6",
				icon: "size-13.5 rounded-lg",
				"icon-xs": "size-8 rounded-sm",
				"icon-sm": "size-11 rounded-tile",
				"icon-lg": "size-15 rounded-xl",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	});

	export type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];
	export type ButtonSize = VariantProps<typeof buttonVariants>["size"];

	export type ButtonProps = WithElementRef<HTMLButtonAttributes> &
		WithElementRef<HTMLAnchorAttributes> & {
			variant?: ButtonVariant;
			size?: ButtonSize;
		};
</script>

<script lang="ts">
	let {
		class: className,
		variant = "default",
		size = "default",
		ref = $bindable(null),
		href = undefined,
		type = "button",
		disabled,
		children,
		...restProps
	}: ButtonProps = $props();
</script>

{#if href}
	<a
		bind:this={ref}
		data-slot="button"
		class={cn(buttonVariants({ variant, size }), className)}
		href={disabled ? undefined : href}
		aria-disabled={disabled}
		role={disabled ? "link" : undefined}
		tabindex={disabled ? -1 : undefined}
		{...restProps}
	>
		{@render children?.()}
	</a>
{:else}
	<button
		bind:this={ref}
		data-slot="button"
		class={cn(buttonVariants({ variant, size }), className)}
		{type}
		{disabled}
		{...restProps}
	>
		{@render children?.()}
	</button>
{/if}
