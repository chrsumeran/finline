<script lang="ts">
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { formatProbability, type Outcome, type PredictionConfidence } from '#lib/predictor.js';

	/** Predicted outcomes grouped by how sure they are. Only calculated ones get numbers. */
	let { outcomes }: { outcomes: Outcome[] } = $props();

	const GROUPS: { confidence: PredictionConfidence; title: string; description: string }[] = [
		{ confidence: 'calculated', title: 'Calculated', description: 'Single-gene traits, worked out from both parents.' },
		{ confidence: 'estimate', title: 'Estimates', description: 'Traits shaped by many genes. A rough guide, not odds.' },
		{ confidence: 'unpredictable', title: "Can't be predicted", description: '' }
	];

	function byTrait(items: Outcome[]): [string, Outcome[]][] {
		const traits = new Map<string, Outcome[]>();
		for (const item of items) traits.set(item.trait, [...(traits.get(item.trait) ?? []), item]);
		return [...traits];
	}
</script>

<div class="flex flex-col gap-8">
	{#each GROUPS as group (group.confidence)}
		{@const items = outcomes.filter((outcome) => outcome.confidence === group.confidence)}
		{#if items.length > 0}
			<section class="flex flex-col gap-4">
				<div class="flex flex-col gap-0.5">
					<h3 class="font-medium">{group.title}</h3>
					{#if group.description}
						<p class="text-sm text-muted-foreground">{group.description}</p>
					{/if}
				</div>

				{#if group.confidence === 'calculated'}
					{#each byTrait(items) as [trait, rows] (trait)}
						<div class="flex flex-col gap-3 rounded-lg bg-muted/50 p-3">
							<h4 class="text-sm font-medium">{trait}</h4>
							<ul class="flex flex-col gap-3">
								{#each rows as row (row.result)}
									<li class="flex flex-col gap-1.5">
										<div class="flex items-baseline justify-between gap-3 text-sm">
											<span>{row.result}</span>
											<span class="font-medium tabular-nums">{formatProbability(row.probability ?? 0)}</span>
										</div>
										<Progress value={(row.probability ?? 0) * 100} class="h-1.5" aria-hidden="true" />
									</li>
								{/each}
							</ul>
							<p class="text-sm text-muted-foreground">
								{[...new Set(rows.map((row) => row.note))].join(' ')}
							</p>
						</div>
					{/each}
				{:else}
					<dl class="flex flex-col gap-3">
						{#each items as item (item.trait)}
							<div class="flex flex-col gap-1 rounded-lg bg-muted/50 p-3">
								<dt class="text-sm font-medium">{item.trait}</dt>
								<dd class="flex flex-col gap-1">
									<span class="text-sm">{item.result}</span>
									<span class="text-sm text-muted-foreground">{item.note}</span>
								</dd>
							</div>
						{/each}
					</dl>
				{/if}
			</section>
		{/if}
	{/each}
</div>
