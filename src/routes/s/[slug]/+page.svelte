<script lang="ts">
	import { onMount } from 'svelte';
	import { Cake, Calendar, LayoutGrid, MapPin, Maximize2 } from '@lucide/svelte';
	import FocusMode from '#lib/components/FocusMode.svelte';
	import { Badge } from '#lib/components/ui/badge';
	import { Button } from '#lib/components/ui/button';
	import {
		formatCompactCountdown,
		formatCountdownParts,
		formatEventDate
	} from '#lib/countdown';

	let { data } = $props();

	let nowMs = $state(Date.now());
	let focusOpen = $state(false);
	let focusIndex = $state(0);

	$effect(() => {
		focusOpen = data.share.defaultMode === 'focus';
	});

	onMount(() => {
		const timer = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(timer);
	});

	let upcomingEvents = $derived(
		data.events.filter((ev) => !formatCountdownParts(ev.start, ev.end, ev.isAllDay, nowMs).isPast)
	);

	function openFocus(index: number) {
		focusIndex = index;
		focusOpen = true;
	}

	const filterLabel = $derived(
		data.share.eventFilter === 'birthday'
			? 'Birthdays only'
			: data.share.eventFilter === 'event'
				? 'Events only'
				: data.share.eventFilter === 'selected'
					? 'Selected events'
					: 'All events'
	);
</script>

<svelte:head>
	<title>{data.share.title} — Daylume</title>
	<meta property="og:title" content="{data.share.title} — Daylume" />
	<meta
		property="og:description"
		content="Live countdown ({filterLabel}) powered by Daylume."
	/>
	<meta name="twitter:card" content="summary" />
</svelte:head>

{#if focusOpen}
	<FocusMode
		events={upcomingEvents}
		startIndex={focusIndex}
		{nowMs}
		title={data.share.title}
		canClose={true}
		closeLabel="List view"
		onClose={() => (focusOpen = false)}
	/>
{:else}
	<div class="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
		<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<div class="space-y-1">
				<div class="flex flex-wrap items-center gap-2">
					<h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">{data.share.title}</h1>
					<Badge variant="secondary">{filterLabel}</Badge>
				</div>
				<p class="text-sm text-muted-foreground">
					Shared live countdown · Next {data.share.days === 365 ? 'year' : `${data.share.days} days`}
				</p>
			</div>

			<div class="flex items-center gap-2">
				<Button
					onclick={() => openFocus(0)}
					disabled={upcomingEvents.length === 0}
					class="gap-1.5"
				>
					<Maximize2 class="size-4" />
					Focus mode
				</Button>
			</div>
		</div>

		{#if upcomingEvents.length === 0}
			<div class="rounded-xl border border-dashed bg-card p-12 text-center">
				<p class="font-medium">No upcoming events in this shared countdown</p>
				<p class="mt-1 text-sm text-muted-foreground">Check back later when new events are added.</p>
			</div>
		{:else}
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each upcomingEvents as ev, index (`${ev.id}-${ev.start}`)}
					<button
						type="button"
						onclick={() => openFocus(index)}
						class="flex cursor-pointer flex-col justify-between gap-4 rounded-xl border bg-card p-5 text-left shadow-xs transition-all hover:border-ring/50 hover:shadow-sm"
					>
						<div class="space-y-2.5">
							<div class="flex items-center justify-between gap-2">
								{#if ev.eventType === 'birthday'}
									<Badge variant="birthday" class="gap-1">
										<Cake class="size-3" />
										Birthday
									</Badge>
								{:else}
									<Badge variant="outline" class="gap-1">
										<Calendar class="size-3" />
										Event
									</Badge>
								{/if}
								<span
									class="size-2.5 rounded-full"
									style="background-color: {ev.calendarColor}"
								></span>
							</div>

							<div>
								<h2 class="line-clamp-2 text-base font-semibold leading-snug">{ev.title}</h2>
								<p class="mt-1 text-xs text-muted-foreground">
									{formatEventDate(ev.start, ev.end, ev.isAllDay)}
								</p>
								{#if ev.location}
									<p class="mt-1 inline-flex items-center gap-1 truncate text-xs text-muted-foreground">
										<MapPin class="size-3 shrink-0" />
										<span class="truncate">{ev.location}</span>
									</p>
								{/if}
							</div>
						</div>

						<div class="border-t pt-3 font-mono text-lg font-semibold tabular-nums {ev.eventType === 'birthday' ? 'text-birthday' : 'text-foreground'}">
							{formatCompactCountdown(formatCountdownParts(ev.start, ev.end, ev.isAllDay, nowMs))}
						</div>
					</button>
				{/each}
			</div>
		{/if}

		<div class="flex items-center justify-center gap-1.5 pt-6 text-xs text-muted-foreground">
			<LayoutGrid class="size-3.5" />
			<span>Powered by <a href="/" class="font-medium text-foreground hover:underline">Daylume</a></span>
		</div>
	</div>
{/if}
