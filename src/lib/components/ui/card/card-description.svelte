<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils';

	type Props = Omit<HTMLAttributes<HTMLParagraphElement>, 'class'> & {
		class?: string;
		children?: import('svelte').Snippet;
	};

	let { class: className = '', children, ...restProps }: Props = $props();
</script>

<p class={cn('text-sm text-muted-foreground', className)} {...restProps}>
	{@render children?.()}
</p>
