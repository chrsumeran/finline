<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";

	export const alertVariants = tv({
		// A tinted panel. Its icon (a direct svg child) sits on a 36px card-colored tile; with a
		// title the tile spans the title and the description, without one the text centers on it.
		base: "group/alert relative grid w-full gap-y-[3px] rounded-xl px-4 py-3.5 text-left text-sm has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-3 *:[svg]:size-9 *:[svg]:rounded-md *:[svg]:bg-card *:[svg]:p-[7px] has-[>[data-slot=alert-title]]:*:[svg]:row-span-2",
		variants: {
			variant: {
				default: "bg-primary-soft *:[svg]:text-primary *:data-[slot=alert-title]:text-primary",
				warning: "bg-warning-soft *:[svg]:text-warning *:data-[slot=alert-title]:text-warning",
				destructive: "bg-destructive-soft *:[svg]:text-destructive *:data-[slot=alert-title]:text-destructive",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	});

	export type AlertVariant = VariantProps<typeof alertVariants>["variant"];
</script>

<script lang="ts">
	import { cn, type WithElementRef } from "#lib/utils.js";
	import type { HTMLAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		variant = "default",
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		variant?: AlertVariant;
	} = $props();
</script>

<div
	bind:this={ref}
	data-slot="alert"
	role="alert"
	class={cn(alertVariants({ variant }), className)}
	{...restProps}
>
	{@render children?.()}
</div>
