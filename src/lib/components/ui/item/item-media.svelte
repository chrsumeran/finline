<script lang="ts" module>
	import { tv, type VariantProps } from "tailwind-variants";

	export const itemMediaVariants = tv({
		// Media stays centered on the row. The icon tile takes the color the row is not.
		base: "flex shrink-0 items-center justify-center gap-2 [&_svg]:pointer-events-none",
		variants: {
			variant: {
				default: "bg-transparent",
				icon: "size-10 rounded-tile bg-card text-muted-foreground group-data-[variant=card]/item:bg-background group-data-[variant=muted]/item:bg-card group-data-[size=xs]/item:size-8 group-data-[size=xs]/item:rounded-sm",
				image: "size-10 overflow-hidden rounded-tile bg-muted group-data-[size=sm]/item:size-8 group-data-[size=xs]/item:size-6 group-data-[size=xs]/item:rounded-sm [&_img]:size-full [&_img]:object-cover",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	});

	export type ItemMediaVariant = VariantProps<typeof itemMediaVariants>["variant"];
</script>

<script lang="ts">
	import { cn, type WithElementRef } from "#lib/utils.js";
	import type { HTMLAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		children,
		variant = "default",
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & { variant?: ItemMediaVariant } = $props();
</script>

<div
	bind:this={ref}
	data-slot="item-media"
	data-variant={variant}
	class={cn(itemMediaVariants({ variant }), className)}
	{...restProps}
>
	{@render children?.()}
</div>
