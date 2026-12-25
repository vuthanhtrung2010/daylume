<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';

	export const badgeVariants = tv({
		base: 'inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
		variants: {
			variant: {
				default: 'border-transparent bg-primary text-primary-foreground',
				secondary: 'border-transparent bg-secondary text-secondary-foreground',
				outline: 'border-border bg-card text-foreground',
				birthday: 'border-birthday/25 bg-birthday-bg text-birthday',
				destructive: 'border-destructive/25 bg-destructive/10 text-destructive'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	});

	export type BadgeVariant = VariantProps<typeof badgeVariants>['variant'];
</script>

<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils';

	type Props = Omit<HTMLAttributes<HTMLSpanElement>, 'class'> & {
		class?: string;
		variant?: BadgeVariant;
		children?: import('svelte').Snippet;
	};

	let { class: className = '', variant = 'default', children, ...restProps }: Props = $props();
</script>

<span
	data-slot="badge"
	data-variant={variant}
	class={cn(badgeVariants({ variant }), className)}
	{...restProps}
>
	{@render children?.()}
</span>
