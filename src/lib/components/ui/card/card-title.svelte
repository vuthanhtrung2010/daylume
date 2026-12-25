<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils';

	type Props = Omit<HTMLAttributes<HTMLHeadingElement>, 'class'> & {
		class?: string;
		children?: import('svelte').Snippet;
	};

	let { class: className = '', children, ...restProps }: Props = $props();
</script>

<h3 class={cn('leading-none font-semibold tracking-tight', className)} {...restProps}>
	{@render children?.()}
</h3>
