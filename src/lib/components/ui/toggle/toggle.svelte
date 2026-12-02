<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";

	export const toggleVariants = tv({
		// "On" is the canvas's pressed look: primary-soft fill, primary text in Black. Outline is its
		// choice chip, a field-framed pebble that gains a 2px primary ring when on.
		base: "group/toggle inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm/5 font-extrabold whitespace-nowrap text-muted-foreground transition-[background-color,color,box-shadow] duration-200 ease-water hover:text-foreground disabled:pointer-events-none disabled:opacity-60 aria-invalid:inset-ring-2 aria-invalid:inset-ring-destructive data-[state=on]:bg-primary-soft data-[state=on]:font-black data-[state=on]:text-primary [&_svg]:pointer-events-none [&_svg]:shrink-0",
		variants: {
			variant: {
				default: "bg-transparent",
				outline: "bg-card text-foreground inset-ring-[1.5px] inset-ring-input data-[state=on]:inset-ring-2 data-[state=on]:inset-ring-primary",
			},
			size: {
				default: "h-11 min-w-11 px-3",
				sm: "h-9 min-w-9 px-2.5",
				lg: "h-13.5 min-w-13.5 px-4 text-[15px]/5",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	});

	export type ToggleVariant = VariantProps<typeof toggleVariants>["variant"];
	export type ToggleSize = VariantProps<typeof toggleVariants>["size"];
	export type ToggleVariants = VariantProps<typeof toggleVariants>;
</script>

<script lang="ts">
	import { Toggle as TogglePrimitive } from "bits-ui";
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		pressed = $bindable(false),
		class: className,
		size = "default",
		variant = "default",
		...restProps
	}: TogglePrimitive.RootProps & {
		variant?: ToggleVariant;
		size?: ToggleSize;
	} = $props();
</script>

<TogglePrimitive.Root
	bind:ref
	bind:pressed
	data-slot="toggle"
	class={cn(toggleVariants({ variant, size }), className)}
	{...restProps}
/>
