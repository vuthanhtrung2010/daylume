<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Cake, Calendar, ChartGantt, List, Maximize2, ArrowUpRight } from '@lucide/svelte';
	import Gantt from '#lib/components/Gantt.svelte';
	import FocusMode from '#lib/components/FocusMode.svelte';
	import { formatCompactCountdown, formatCountdownParts, formatEventDate } from '#lib/countdown';
	import { season, shareTheme } from '#lib/season';
	import ThemeSwitcher from '#lib/components/ThemeSwitcher.svelte';
	let { data } = $props();
	let nowMs = $state(Date.now());
	let focus = $derived(data.share.defaultMode === 'focus');
	let gantt = $derived(data.share.defaultMode === 'gantt');
	let index = $state(0);
	const theme = $derived(shareTheme(page.url.searchParams.get('theme')));
	const preview = $derived(
		new URL('/share-' + (theme === 'auto' ? season(new Date()) : theme) + '.png', page.url.origin)
			.href
	);
	onMount(() => {
		const timer = setInterval(() => (nowMs = Date.now()), 1000);
		return () => clearInterval(timer);
	});
	const events = $derived(
		data.events.filter((ev) => !formatCountdownParts(ev.start, ev.end, ev.isAllDay, nowMs).isPast)
	);
	function openFocus(i: number) {
		index = i;
		focus = true;
	}
	const description = $derived(
		'Live countdowns for ' +
			(data.share.days === 365 ? 'the next year' : 'the next ' + data.share.days + ' days') +
			' on Daylume.'
	);
</script>

<svelte:head>
	<title>{data.share.title} — Daylume</title>
	<meta name="robots" content="noindex,nofollow" />
	<meta name="referrer" content="no-referrer" />
	<meta property="og:title" content={data.share.title} />
	<meta property="og:site_name" content="Daylume" />
	<meta property="og:type" content="website" />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={preview} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:image" content={preview} />
</svelte:head>

{#if focus && events.length}
	<FocusMode
		{events}
		startIndex={index}
		{nowMs}
		title={data.share.title}
		closeLabel={gantt ? 'Gantt view' : 'List view'}
		onClose={() => (focus = false)}
	/>
{/if}
<div
	hidden={focus && events.length > 0}
	class="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-10"
>
	<div class="flex items-center justify-between gap-2">
		<a href="/" class="flex items-center gap-2 font-semibold">
			<img src="/daylume.png" class="rounded-lg" alt="" width="30" height="30" />Daylume
		</a>
		<div class="flex items-center gap-2">
			<span class="hidden text-xs text-muted-foreground sm:inline">Shared countdown</span>
			<ThemeSwitcher compact />
		</div>
	</div>
	<header class="cover rounded-3xl text-white">
		<div class="space-y-2">
			<p class="text-sm text-white/85">
				Next {data.share.days === 365 ? 'year' : data.share.days + ' days'}
			</p>
			<h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">{data.share.title}</h1>
			{#if events.length}
				<button
					onclick={() => openFocus(0)}
					class="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-primary hover:bg-accent"
				>
					<Maximize2 size={15} />Focus mode
				</button>
			{/if}
		</div>
	</header>
	{#if events.length}
		<div class="flex items-center justify-between">
			<h2 class="font-semibold">
				Upcoming <span class="ml-1 text-sm text-muted-foreground">{events.length}</span>
			</h2>
			<div data-slot="segmented" class="flex rounded-xl border bg-card p-1">
				<button class="view" aria-pressed={!gantt} onclick={() => (gantt = false)}>
					<List size={15} />List
				</button>
				<button class="view" aria-pressed={gantt} onclick={() => (gantt = true)}>
					<ChartGantt size={15} />Gantt
				</button>
			</div>
		</div>
		{#if gantt}
			<Gantt {events} {nowMs} days={data.share.days} onOpen={openFocus} />
		{:else}
			<ul data-slot="agenda" class="divide-y overflow-hidden rounded-2xl border bg-card">
				{#each events as ev, i (ev)}
					<li>
						<button
							class="flex w-full items-center gap-3 p-4 text-left hover:bg-accent/50 sm:gap-5 sm:p-5"
							onclick={() => openFocus(i)}
						>
							{#if ev.eventType === 'birthday'}<span
									class="rounded-xl bg-birthday-bg p-2.5 text-birthday"
								>
									<Cake size={18} />
								</span>
							{:else}<span class="rounded-xl bg-accent p-2.5 text-primary">
									<Calendar size={18} />
								</span>{/if}
							<span class="min-w-0 flex-1 wrap-anywhere">
								<span class="block font-semibold">{ev.title}</span>
								<span class="block text-xs text-muted-foreground sm:text-sm">
									{formatEventDate(ev.start, ev.end, ev.isAllDay)}{ev.location
										? ' · ' + ev.location
										: ''}
								</span>
							</span>
							<span class="text-right text-sm font-semibold text-primary tabular-nums sm:text-base">
								{formatCompactCountdown(formatCountdownParts(ev.start, ev.end, ev.isAllDay, nowMs))}
							</span>
							<ArrowUpRight class="hidden text-muted-foreground sm:block" size={16} />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
		<p class="rounded-xl border bg-card p-10 text-center">
			No upcoming events in this shared countdown.
		</p>
	{/if}
</div>

<style>
	.cover {
		background: var(--scene-color) var(--scene) right bottom / auto 215px no-repeat;
		overflow: hidden;
	}
	.cover div {
		padding: 32px;
		min-height: 215px;
		max-width: 68%;
		padding-right: 16%;
		overflow-wrap: anywhere;
		background: linear-gradient(90deg, var(--scene-color) 70%, transparent);
	}
	.view {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		font-size: 14px;
		border-radius: 8px;
	}
	.view[aria-pressed='true'] {
		background: var(--primary);
		color: white;
	}
	@media (max-width: 700px) {
		.cover {
			background-size: auto 135px;
		}
		.cover div {
			max-width: none;
			background: none;
			padding: 22px 22px 148px;
		}
	}
</style>
