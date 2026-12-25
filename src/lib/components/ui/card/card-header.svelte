<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils';

	type Props = Omit<HTMLAttributes<HTMLDivElement>, 'class'> & {
		class?: string;
		children?: import('svelte').Snippet;
	};

	let { class: className = '', children, ...restProps }: Props = $props();
</script>

<div class={cn('flex flex-col gap-1.5 p-6', className)} {...restProps}>
	{@render children?.()}
</div>
