<script lang="ts">
	import { ChevronLeft, ChevronRight, Cake } from '@lucide/svelte';
	import { calendarDay, span, type TimelineEvent } from '#lib/timeline';
	import { formatEventDate } from '#lib/countdown';
	let {
		events,
		nowMs,
		days,
		onOpen
	}: { events: TimelineEvent[]; nowMs: number; days: number; onOpen: (index: number) => void } =
		$props();
	let zoom = $state(0);
	let offset = $state(0);
	const today = $derived(calendarDay(nowMs));
	const period = $derived(zoom < days ? zoom : 0);
	const start = $derived(period && offset < days ? offset : 0);
	const size = $derived(Math.min(period || days, days - start));
	const first = $derived(today + start);
	const formatter = new Intl.DateTimeFormat(undefined, {
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC'
	});
	const date = (day: number) => formatter.format(day * 86400000);
	const ticks = $derived(
		Array.from({ length: Math.min(size, 5) }, (_, i) => Math.floor((i * size) / Math.min(size, 5)))
	);
	const rows = $derived(
		events.flatMap((ev, index) => {
			const bar = span(ev, first, size);
			return bar ? [{ ev, index, bar }] : [];
		})
	);
</script>

<section
	data-slot="gantt"
	class="overflow-hidden rounded-2xl border bg-card"
	aria-label="Gantt timeline"
>
	<div class="flex flex-wrap items-center justify-between gap-2 border-b p-3 text-sm">
		<div class="flex items-center gap-1">
			<button
				aria-label="Previous period"
				disabled={start === 0}
				onclick={() => (offset = Math.max(0, start - period))}
			>
				<ChevronLeft size={16} />
			</button>
			<strong class="text-xs sm:text-sm" aria-live="polite">
				{date(first)} – {date(first + size - 1)}
			</strong>
			<button
				aria-label="Next period"
				disabled={start + size >= days}
				onclick={() => (offset = start + size)}
			>
				<ChevronRight size={16} />
			</button>
		</div>
		<div class="flex gap-1">
			{#each [0, 30, 7].filter((n) => n < days) as n (n)}
				<button
					aria-pressed={period === n}
					onclick={() => {
						zoom = n;
						offset = 0;
					}}
				>
					{n ? n + ' days' : 'Overview'}
				</button>
			{/each}
		</div>
	</div>
	<div class="overflow-x-auto">
		<div class="w-full">
			<div class="line bg-muted/50 text-xs text-muted-foreground">
				<span class="p-4">Events ({rows.length})</span>
				<div class="track">
					{#each ticks as tick (tick)}<span
							class="tick absolute pl-1 sm:pl-2"
							style:left={(100 * tick) / size + '%'}
						>
							{date(first + tick)}
						</span>{/each}
				</div>
			</div>
			{#each rows as row (row.index)}
				{const label = $derived(formatEventDate(row.ev.start, row.ev.end, row.ev.isAllDay))}
				<button
					class="line w-full border-t text-left hover:bg-accent/40"
					onclick={() => onOpen(row.index)}
					title={row.ev.title + ' · ' + label}
				>
					<span class="min-w-0 px-2 py-3 sm:px-4">
						<span class="flex items-center gap-1 text-sm font-medium">
							{#if row.ev.eventType === 'birthday'}<Cake
									class="shrink-0 text-birthday"
									size={14}
								/>{/if}<span class="line-clamp-2 wrap-anywhere">{row.ev.title}</span>
						</span>
						<span class="block text-xs text-muted-foreground">{label}</span>
					</span>
					<span class="track">
						{#each ticks as tick (tick)}<span
								class="absolute inset-y-0 border-l"
								style:left={(100 * tick) / size + '%'}
							></span>{/each}
						<span
							class={['bar', row.ev.eventType === 'birthday' ? 'bg-birthday' : 'bg-primary']}
							style:left={`min(${row.bar.left}%, 100% - 7px)`}
							style:width={row.bar.width + '%'}
						></span>
					</span>
				</button>
			{/each}
		</div>
	</div>
	{#if !rows.length}<p class="p-8 text-center text-sm text-muted-foreground">
			No events in this period.
		</p>{/if}
</section>

<style>
	button:not(.line) {
		padding: 7px;
		border-radius: 8px;
		font-size: 13px;
	}
	button:not(.line):enabled:hover,
	button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--primary);
	}
	button:disabled {
		opacity: 0.35;
	}
	.line {
		display: grid;
		grid-template-columns: clamp(175px, 30%, 290px) 1fr;
	}
	.track {
		position: relative;
		display: flex;
		align-items: center;
		margin-right: 16px;
		overflow: hidden;
	}
	.bar {
		position: absolute;
		height: 16px;
		min-width: 7px;
		border-radius: 5px;
	}
	@media (max-width: 639px) {
		.line {
			grid-template-columns: 46% 1fr;
		}
		.track {
			margin-right: 8px;
		}
		.tick {
			font-size: 11px;
		}
		.tick:not(:first-child):not(:nth-child(3)) {
			display: none;
		}
	}
</style>
