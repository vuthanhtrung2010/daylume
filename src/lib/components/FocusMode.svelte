<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Cake,
		Calendar,
		ChevronLeft,
		ChevronRight,
		MapPin,
		Maximize2,
		Minimize2,
		X
	} from '@lucide/svelte';
	import { formatCountdownParts, formatEventDate, pad2 } from '#lib/countdown';

	export interface FocusEventItem {
		title: string;
		eventType: 'event' | 'birthday';
		isAllDay: boolean;
		start: string;
		end: string | null;
		calendarColor: string;
		location: string | null;
	}

	type Props = {
		events: FocusEventItem[];
		startIndex?: number;
		nowMs: number;
		title?: string;
		canClose?: boolean;
		closeLabel?: string;
		onClose?: () => void;
	};

	let {
		events,
		startIndex = 0,
		nowMs,
		title = 'Daylume',
		canClose = true,
		closeLabel = 'Exit Focus Mode',
		onClose
	}: Props = $props();

	let position = $derived(startIndex);
	let currentIndex = $derived(position < events.length ? position : 0);
	let isFullscreen = $state(false);
	let containerEl: HTMLDivElement | null = null;

	let activeEvent = $derived(events[currentIndex] ?? null);
	let parts = $derived(
		activeEvent
			? formatCountdownParts(activeEvent.start, activeEvent.end, activeEvent.isAllDay, nowMs)
			: null
	);

	function prev() {
		if (events.length <= 1) return;
		position = (currentIndex - 1 + events.length) % events.length;
	}

	function next() {
		if (events.length <= 1) return;
		position = (currentIndex + 1) % events.length;
	}

	async function toggleFullscreen() {
		try {
			if (!document.fullscreenElement && containerEl) {
				await containerEl.requestFullscreen();
			} else if (document.fullscreenElement) {
				await document.exitFullscreen();
			}
		} catch {
			/* Fullscreen API may be blocked in some contexts */
		}
	}

	onMount(() => {
		const onFsChange = () => {
			isFullscreen = Boolean(document.fullscreenElement);
		};
		const onKeydown = (e: KeyboardEvent) => {
			if (e.key === 'ArrowLeft') prev();
			else if (e.key === 'ArrowRight') next();
			else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
			else if (e.key === 'Escape' && canClose && !document.fullscreenElement) onClose?.();
		};
		document.addEventListener('fullscreenchange', onFsChange);
		window.addEventListener('keydown', onKeydown);
		return () => {
			document.removeEventListener('fullscreenchange', onFsChange);
			window.removeEventListener('keydown', onKeydown);
		};
	});
</script>

<div
	{@attach (node) => {
		containerEl = node;
		return () => {
			containerEl = null;
		};
	}}
	class="focus-stage fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto text-white"
>
	<!-- Top controls -->
	<div class="relative flex items-center justify-between gap-3 px-5 py-4 sm:px-8 sm:py-6">
		<div class="flex min-w-0 items-center gap-3">
			<span class="truncate text-sm font-medium tracking-wide text-white/75">{title}</span>
			{#if events.length > 1}
				<span
					class="shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/70"
				>
					{currentIndex + 1} / {events.length}
				</span>
			{/if}
		</div>

		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={toggleFullscreen}
				aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
				title={isFullscreen ? 'Exit fullscreen (F)' : 'Enter fullscreen (F)'}
				class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/15"
			>
				{#if isFullscreen}
					<Minimize2 class="size-3.5" />
					<span class="hidden sm:inline">Window</span>
				{:else}
					<Maximize2 class="size-3.5" />
					<span class="hidden sm:inline">Fullscreen</span>
				{/if}
			</button>

			{#if canClose && onClose}
				<button
					type="button"
					onclick={onClose}
					aria-label={closeLabel}
					class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/15"
				>
					<X class="size-3.5" />
					<span class="hidden sm:inline">{closeLabel}</span>
				</button>
			{/if}
		</div>
	</div>

	<!-- Center Hero -->
	<div class="relative flex flex-1 flex-col items-center justify-center px-3 py-6 text-center">
		{#if activeEvent && parts}
			<div class="max-w-full min-w-0 space-y-6 wrap-anywhere sm:space-y-8 md:max-w-4xl">
				<div class="flex flex-wrap items-center justify-center gap-2">
					{#if activeEvent.eventType === 'birthday'}
						<span
							class="inline-flex items-center gap-1.5 rounded-full border border-pink-400/35 bg-pink-500/20 px-3 py-1 text-xs font-medium text-pink-200"
						>
							<Cake class="size-3.5" />
							Birthday
						</span>
					{:else}
						<span
							class="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white/85"
						>
							<Calendar class="size-3.5" />
							Event
						</span>
					{/if}
				</div>

				<div class="space-y-2">
					<h1 class="text-3xl font-semibold tracking-tight text-white sm:text-5xl md:text-6xl">
						{activeEvent.title}
					</h1>
					<p class="text-sm text-white/65 sm:text-base">
						{formatEventDate(activeEvent.start, activeEvent.end, activeEvent.isAllDay)}
					</p>
					{#if activeEvent.location}
						<p
							class="inline-flex items-center justify-center gap-1.5 text-xs text-white/55 sm:text-sm"
						>
							<MapPin class="size-3.5" />
							{activeEvent.location}
						</p>
					{/if}
				</div>

				{#if parts.isOngoing}
					<div
						class="inline-flex items-center rounded-2xl border border-white/30 bg-white/10 px-8 py-4 text-2xl font-semibold text-white sm:text-4xl"
					>
						Happening now
					</div>
				{:else if parts.isPast}
					<div
						class="inline-flex items-center rounded-2xl border border-white/15 bg-white/10 px-8 py-4 text-2xl font-medium text-white/75 sm:text-4xl"
					>
						Started
					</div>
				{:else}
					<div class="grid grid-cols-4 gap-1.5 sm:gap-6">
						{#each [{ label: 'Days', value: String(parts.days) }, { label: 'Hours', value: pad2(parts.hours) }, { label: 'Minutes', value: pad2(parts.minutes) }, { label: 'Seconds', value: pad2(parts.seconds) }] as unit (unit.label)}
							<div
								class="flex flex-col items-center rounded-2xl border border-white/12 bg-white/6 px-1 py-4 backdrop-blur-sm sm:min-w-32 sm:px-6 sm:py-6"
							>
								<span class="text-2xl font-semibold tabular-nums sm:text-6xl md:text-7xl">
									{unit.value}
								</span>
								<span
									class="mt-1.5 text-[10px] font-medium tracking-wide text-white/55 uppercase sm:text-xs"
								>
									{unit.label}
								</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{:else}
			<p class="text-lg text-white/60">No upcoming events to display.</p>
		{/if}
	</div>

	<!-- Bottom navigation -->
	<div class="relative flex items-center justify-center gap-4 px-6 pb-6 sm:pb-8">
		{#if events.length > 1}
			<button
				type="button"
				onclick={prev}
				aria-label="Previous event"
				class="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/30 bg-black/55 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-black/75"
			>
				<ChevronLeft class="size-4" />
				Prev
			</button>
			<span class="hidden rounded-full bg-black/50 px-3 py-1 text-xs text-white sm:inline">
				Use ← / → keys · F for fullscreen
			</span>
			<button
				type="button"
				onclick={next}
				aria-label="Next event"
				class="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/30 bg-black/55 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-black/75"
			>
				Next
				<ChevronRight class="size-4" />
			</button>
		{:else}
			<span class="hidden rounded-full bg-black/50 px-3 py-1 text-xs text-white sm:inline">
				Press F for fullscreen
			</span>
		{/if}
	</div>
</div>

<style>
	.focus-stage {
		background: linear-gradient(0deg, rgba(0, 0, 0, 0.4), transparent 21%), var(--scene-color);
		isolation: isolate;
	}
	.focus-stage::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		background:
			linear-gradient(180deg, var(--scene-color), transparent 52%, rgba(0, 0, 0, 0.55)),
			var(--scene) right bottom / auto 100% no-repeat;
		height: min(32vh, 330px);
		top: auto;
	}
	:global(body:has(.focus-stage)) {
		overflow: hidden;
	}
</style>
