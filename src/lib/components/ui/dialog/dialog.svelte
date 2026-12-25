<script lang="ts">
	import { Dialog as DialogPrimitive } from 'bits-ui';
	import { X } from '@lucide/svelte';
	import { cn } from '#lib/utils';

	type Props = {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		title?: string;
		description?: string;
		class?: string;
		children?: import('svelte').Snippet;
	};

	let {
		open = $bindable(false),
		onOpenChange,
		title,
		description,
		class: className = '',
		children
	}: Props = $props();
</script>

<DialogPrimitive.Root bind:open {onOpenChange}>
	<DialogPrimitive.Portal>
		<DialogPrimitive.Overlay
			class="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs transition-opacity"
		/>
		<DialogPrimitive.Content
			data-slot="dialog"
			class={cn(
				'fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border bg-card p-6 text-card-foreground shadow-xl',
				className
			)}
		>
			{#if title || description}
				<div class="flex flex-col gap-1.5 pr-8">
					{#if title}
						<DialogPrimitive.Title class="text-lg leading-tight font-semibold tracking-tight">
							{title}
						</DialogPrimitive.Title>
					{/if}
					{#if description}
						<DialogPrimitive.Description class="text-sm text-muted-foreground">
							{description}
						</DialogPrimitive.Description>
					{/if}
				</div>
			{/if}

			{@render children?.()}

			<DialogPrimitive.Close
				aria-label="Close"
				class="absolute top-4 right-4 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			>
				<X class="size-4" />
			</DialogPrimitive.Close>
		</DialogPrimitive.Content>
	</DialogPrimitive.Portal>
</DialogPrimitive.Root>
