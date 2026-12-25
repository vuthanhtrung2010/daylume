<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils';

	type Props = Omit<HTMLAttributes<HTMLDivElement>, 'class'> & {
		class?: string;
		children?: import('svelte').Snippet;
	};

	let { class: className = '', children, ...restProps }: Props = $props();
</script>

<div
	data-slot="card"
	class={cn('rounded-xl border bg-card text-card-foreground shadow-xs', className)}
	{...restProps}
>
	{@render children?.()}
</div>
