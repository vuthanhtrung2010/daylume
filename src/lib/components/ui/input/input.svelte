<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils';

	type Props = Omit<HTMLInputAttributes, 'class'> & {
		class?: string;
		value?: string | number | null;
	};

	let { class: className = '', value = $bindable(''), ...restProps }: Props = $props();
</script>

<input
	data-slot="input"
	bind:value
	class={cn(
		'flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
		className
	)}
	{...restProps}
/>
