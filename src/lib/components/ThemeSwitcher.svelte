<script lang="ts">
	import { onMount } from 'svelte';
	import { DropdownMenu } from 'bits-ui';
	import { Check, Palette } from '@lucide/svelte';
	import {
		DEFAULT_UI_THEME,
		applyUiTheme,
		getUiThemeMeta,
		readUiTheme,
		uiThemes,
		type UiThemeId
	} from '#lib/ui-theme';

	let { compact = false }: { compact?: boolean } = $props();

	let current = $state<UiThemeId>(DEFAULT_UI_THEME);
	let meta = $derived(getUiThemeMeta(current));

	onMount(() => {
		current = readUiTheme();
		applyUiTheme(current);
	});

	function select(id: UiThemeId) {
		current = id;
		applyUiTheme(id);
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		data-slot="theme-trigger"
		aria-label={`UI theme: ${meta.label}`}
		title={`Switch UI theme (${meta.label})`}
		class="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border bg-card px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent sm:h-9 sm:px-2.5 sm:text-sm"
	>
		<Palette class="size-4 shrink-0" />
		{#if !compact}
			<span class="hidden lg:inline">{meta.label}</span>
		{/if}
		<span class="flex items-center -space-x-1" aria-hidden="true">
			{#each meta.swatches as swatch (swatch)}
				<span class="size-2.5 rounded-full border border-black/25" style:background-color={swatch}
				></span>
			{/each}
		</span>
	</DropdownMenu.Trigger>

	<DropdownMenu.Content
		data-slot="dropdown"
		align="end"
		sideOffset={6}
		class="z-50 min-w-56 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg"
	>
		<div
			class="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
		>
			UI Theme
		</div>
		{#each uiThemes as theme (theme.id)}
			<DropdownMenu.Item
				onSelect={() => select(theme.id)}
				class="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
			>
				<div class="flex min-w-0 items-center gap-2.5">
					<span class="flex shrink-0 items-center -space-x-1" aria-hidden="true">
						{#each theme.swatches as swatch (swatch)}
							<span
								class="size-3.5 rounded-full border border-black/25"
								style:background-color={swatch}
							></span>
						{/each}
					</span>
					<div class="min-w-0">
						<div class="truncate font-medium">{theme.label}</div>
						<div class="truncate text-[11px] text-muted-foreground">{theme.description}</div>
					</div>
				</div>
				{#if current === theme.id}
					<Check class="size-4 shrink-0 text-primary" />
				{/if}
			</DropdownMenu.Item>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
