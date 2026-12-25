<script lang="ts">
	import {
		AlertTriangle,
		Check,
		ChevronDown,
		CalendarDays,
		ArrowUpRight,
		TreePine,
		Cake,
		Calendar,
		ExternalLink,
		MapPin,
		Pin,
		PinOff,
		Plus,
		RefreshCw,
		Search,
		Share2,
		ChartGantt,
		Maximize2
	} from '@lucide/svelte';
	import Gantt from '#lib/components/Gantt.svelte';
	import FocusMode from '#lib/components/FocusMode.svelte';
	import ShareDialog from '#lib/components/ShareDialog.svelte';
	import { Badge } from '#lib/components/ui/badge';
	import { Button } from '#lib/components/ui/button';
	import { Card, CardContent } from '#lib/components/ui/card';
	import { Dialog } from '#lib/components/ui/dialog';
	import { Input } from '#lib/components/ui/input';
	import {
		isGoogleHoliday,
		formatCompactCountdown,
		formatCountdownParts,
		formatEventDate,
		pad2,
		type CountdownEvent,
		type CalendarWarning
	} from '#lib/countdown';

	let { data } = $props();

	import { deserialize } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { DropdownMenu } from 'bits-ui';
	import { onMount } from 'svelte';
	let events: CountdownEvent[] = $derived(data.events);
	let warnings: CalendarWarning[] = $derived(data.warnings);
	let days = $derived(data.days);
	let hideHolidays = $state(false);
	let error = $state('');
	const ranges = [30, 90, 365];
	const categories = ['all', 'event', 'birthday'] as const;
	const labels = { all: 'All', event: 'Events', birthday: 'Birthdays' };
	const month = new Intl.DateTimeFormat('en', { month: 'short' });
	const weekday = new Intl.DateTimeFormat('en', { weekday: 'short' });
	function savePreference() {
		hideHolidays = !hideHolidays;
		try {
			localStorage.setItem('daylume.hideHolidays', String(hideHolidays));
		} catch {
			/* Session only */
		}
	}
	let typeFilter = $state<'all' | 'event' | 'birthday'>('all');
	let searchQuery = $state('');
	let refreshing = $state(false);
	let pinningKey = $state<string | null>(null);
	let selectedEvent = $state<CountdownEvent | null>(null);
	let dialogOpen = $state(false);
	let shareOpen = $state(false);
	let gantt = $state(false);
	let focusOpen = $state(false);
	let nowMs = $state(Date.now());

	onMount(() => {
		try {
			hideHolidays = localStorage.getItem('daylume.hideHolidays') === 'true';
		} catch {
			/* Storage unavailable */
		}
		const timer = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(timer);
	});

	let available = $derived(
		events.filter(
			(ev) =>
				(!hideHolidays || !isGoogleHoliday(ev)) &&
				!formatCountdownParts(ev.start, ev.end, ev.isAllDay, nowMs).isPast
		)
	);
	let counts = $derived.by(() => {
		let eventCount = 0;
		let birthdayCount = 0;
		for (const ev of available) {
			if (ev.eventType === 'birthday') birthdayCount += 1;
			else eventCount += 1;
		}
		return { all: available.length, event: eventCount, birthday: birthdayCount };
	});

	let filteredEvents = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return available.filter((ev) => {
			if (typeFilter !== 'all' && ev.eventType !== typeFilter) return false;
			if (!q) return true;
			return (
				ev.title.toLowerCase().includes(q) ||
				ev.calendarSummary.toLowerCase().includes(q) ||
				ev.accountEmail.toLowerCase().includes(q) ||
				(ev.location?.toLowerCase().includes(q) ?? false)
			);
		});
	});

	let heroEvent = $derived(filteredEvents.find((e) => e.isPinned) ?? filteredEvents[0]);
	let agenda = $derived(filteredEvents.filter((e) => e !== heroEvent));
	let heroParts = $derived(
		heroEvent
			? formatCountdownParts(heroEvent.start, heroEvent.end, heroEvent.isAllDay, nowMs)
			: null
	);

	async function loadEvents(nextDays = days) {
		refreshing = true;
		error = '';
		try {
			if (nextDays !== days) {
				await goto(`/?days=${nextDays}`);
			} else {
				await invalidateAll();
			}
		} catch {
			error = 'Could not refresh countdowns. Please try again.';
		} finally {
			refreshing = false;
		}
	}

	async function togglePin(ev: CountdownEvent, e?: MouseEvent) {
		e?.stopPropagation();
		error = '';
		pinningKey = ev.key;
		try {
			const formData = new FormData();
			formData.set('googleAccountId', ev.googleAccountId);
			formData.set('calendarId', ev.calendarId);
			formData.set('eventId', ev.eventId);
			const res = await fetch('/?/pin', {
				method: 'POST',
				body: formData
			});
			const result = deserialize(await res.text());
			if (result.type !== 'success') throw new Error();
			const pinned = Boolean(result.data?.pinned);
			events = events.map((item) => (item.key === ev.key ? { ...item, isPinned: pinned } : item));
			if (selectedEvent?.key === ev.key) {
				selectedEvent = { ...selectedEvent, isPinned: pinned };
			}
		} catch {
			error = 'Unable to update pin. Please try again.';
		} finally {
			pinningKey = null;
		}
	}

	function openDetails(ev: CountdownEvent) {
		selectedEvent = ev;
		dialogOpen = true;
	}
</script>

<div class="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h1 class="text-xl font-semibold tracking-tight sm:text-3xl">Countdowns</h1>
		{#if data.accountCount}
			<div class="flex flex-wrap items-center gap-2">
				<Button
					variant={gantt ? 'default' : 'outline'}
					aria-label="Gantt view"
					title="Gantt view"
					aria-pressed={gantt}
					onclick={() => (gantt = !gantt)}
					class="gap-1.5 px-2.5 sm:px-3"
				>
					<ChartGantt size={16} /><span class="hidden sm:inline">Gantt</span>
				</Button>
				<Button
					variant="outline"
					disabled={filteredEvents.length === 0}
					onclick={() => (focusOpen = true)}
					title="Focus mode"
					class="gap-1.5 px-2.5 sm:px-3"
				>
					<Maximize2 size={16} />
					<span class="hidden sm:inline">Focus</span>
				</Button>
				<Button
					variant="outline"
					onclick={() => (shareOpen = true)}
					title="Share countdowns"
					class="gap-1.5 px-2.5 sm:px-3"
				>
					<Share2 size={16} />
					<span class="hidden sm:inline">Share</span>
				</Button>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger
						data-slot="range-trigger"
						disabled={refreshing}
						class="inline-flex h-9 items-center gap-1 rounded-lg border bg-card px-2 text-sm font-medium hover:bg-accent sm:gap-2 sm:px-3"
					>
						<CalendarDays size={16} />Next {days === 365 ? 'year' : days + ' days'}<ChevronDown
							size={15}
						/>
					</DropdownMenu.Trigger>
					<DropdownMenu.Content
						data-slot="dropdown"
						align="end"
						sideOffset={5}
						class="z-50 min-w-44 rounded-xl border bg-card p-1 shadow-lg"
					>
						{#each ranges as range (range)}
							<DropdownMenu.Item
								onSelect={() => loadEvents(range)}
								class="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm outline-none data-highlighted:bg-accent"
							>
								Next {range === 365 ? 'year' : range + ' days'}{#if days === range}<Check
										size={15}
									/>{/if}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<Button
					variant="outline"
					aria-label="Refresh countdowns"
					title="Refresh"
					disabled={refreshing}
					onclick={() => loadEvents(days)}
					class="px-2.5"
				>
					<RefreshCw class={refreshing ? 'animate-spin' : ''} size={16} />
				</Button>
			</div>
		{/if}
	</div>
	{#if error}<p role="alert" class="text-destructive">{error}</p>{/if}
	{#if data.dbMissing}
		<div
			class="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-50 p-4 text-sm text-amber-950"
		>
			<AlertTriangle class="mt-0.5 size-4 shrink-0 text-amber-600" />
			<p>
				Cloudflare D1 binding (<code>DB</code>) is not available in this environment. Run with
				Wrangler or deploy to Cloudflare Workers with your D1 database configured.
			</p>
		</div>
	{/if}

	{#if warnings.length > 0}
		<div class="space-y-2">
			{#each warnings as warning (`${warning.googleAccountId}-${warning.reason}`)}
				<div
					class="flex flex-col gap-2 rounded-xl border border-amber-500/35 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
				>
					<div class="flex items-center gap-2">
						<AlertTriangle class="size-4 shrink-0 text-amber-600" />
						<span>{warning.message}</span>
					</div>
					<Button href="/accounts" variant="outline" size="sm" class="bg-card">
						Manage accounts
					</Button>
				</div>
			{/each}
		</div>
	{/if}

	{#if data.accountCount === 0}
		<Card class="border-dashed">
			<CardContent class="flex flex-col items-center justify-center gap-4 py-16 text-center">
				<span class="flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
					<Calendar class="size-7" />
				</span>
				<div class="space-y-1.5">
					<h2 class="text-xl font-semibold tracking-tight">Connect your Google Calendar</h2>
					<p class="max-w-md text-sm text-muted-foreground">
						Link one or more Google accounts to see live countdowns for upcoming events and
						birthdays in one unified dashboard.
					</p>
				</div>
				<Button href="/auth/google" size="lg" class="gap-2">
					<Plus class="size-4" />
					Connect Google Account
				</Button>
			</CardContent>
		</Card>
	{:else}
		{#if !gantt && heroEvent && heroParts}
			{const featured = $derived(heroEvent)}
			<section class="feature">
				<div class="feature-copy">
					<div class="flex items-center gap-2 text-sm font-medium text-amber-100">
						{#if featured.isPinned}<Pin size={16} />Pinned
						{:else if heroParts.isOngoing}<span class="size-2 rounded-full bg-emerald-300"
							></span>Happening now
						{:else}Up next{/if}
					</div>
					<h2 class="my-2 text-3xl font-semibold tracking-tight sm:text-4xl">{featured.title}</h2>
					<p class="text-sm text-white/85">
						{formatEventDate(featured.start, featured.end, featured.isAllDay)}
					</p>
					{#if !heroParts.isOngoing}
						<div class="mt-3 flex gap-4 tabular-nums">
							{#each [['Days', heroParts.days], ['Hrs', pad2(heroParts.hours)], ['Min', pad2(heroParts.minutes)], ['Sec', pad2(heroParts.seconds)]] as unit (unit[0])}
								<span class="text-xl font-semibold">
									{unit[1]} <span class="text-xs font-normal text-white/80">{unit[0]}</span>
								</span>
							{/each}
						</div>
					{:else if featured.isPinned}<p>Happening now</p>{/if}
					<div class="mt-5 flex gap-2">
						<button
							class="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-primary hover:bg-accent"
							onclick={() => openDetails(featured)}
						>
							View details <ArrowUpRight size={15} />
						</button>
						<button
							class="flex items-center gap-2 rounded-lg border border-white/30 px-3 text-sm hover:bg-white/15"
							disabled={!!pinningKey}
							onclick={() => togglePin(featured)}
						>
							{#if featured.isPinned}<PinOff size={15} />Unpin{:else}<Pin size={15} />Pin event{/if}
						</button>
					</div>
				</div>
			</section>
		{/if}
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div data-slot="segmented" class="flex gap-1 rounded-xl border bg-card p-1">
				{#each categories as category (category)}
					<button
						class="category"
						aria-pressed={typeFilter === category}
						onclick={() => (typeFilter = category)}
					>
						{labels[category]} <span>{counts[category]}</span>
					</button>
				{/each}
			</div>
			<div class="flex flex-wrap items-center gap-4 max-sm:w-full">
				<label class="flex cursor-pointer items-center gap-2 text-sm">
					<input
						class="rounded border-input text-primary focus:ring-primary"
						type="checkbox"
						checked={hideHolidays}
						onchange={savePreference}
					/>Hide Google holidays
				</label>
				<div class="relative max-sm:w-full">
					<Search class="absolute top-2.5 left-3 text-muted-foreground" size={16} /><Input
						type="search"
						bind:value={searchQuery}
						placeholder="Search countdowns"
						aria-label="Search countdowns"
						class="pl-9"
					/>
				</div>
			</div>
		</div>
		{#if filteredEvents.length === 0}
			<Card class="border-dashed">
				<CardContent class="py-12 text-center">
					<p class="font-medium">No matching countdowns</p>
					<p class="mt-1 text-sm text-muted-foreground">
						Try switching filters, extending the time range, or enabling more calendars in
						<a href="/accounts" class="underline underline-offset-4">Accounts</a>.
					</p>
				</CardContent>
			</Card>
		{:else if gantt}<Gantt
				events={filteredEvents}
				{nowMs}
				{days}
				onOpen={(i) => openDetails(filteredEvents[i])}
			/>
		{:else if agenda.length}
			<ul data-slot="agenda" class="divide-y overflow-hidden rounded-2xl border bg-card">
				{#each agenda as ev (ev.key)}
					{const date = $derived(new Date(ev.isAllDay ? ev.start + 'T00:00:00' : ev.start))}
					{const parts = $derived(formatCountdownParts(ev.start, ev.end, ev.isAllDay, nowMs))}
					{const birthday = $derived(ev.eventType === 'birthday')}
					<li class="flex items-center pr-2 hover:bg-accent/40 sm:pr-4">
						<button class="row" onclick={() => openDetails(ev)}>
							<span class="date">{month.format(date)}<strong>{date.getDate()}</strong></span>
							<span class="min-w-0">
								<span class="line-clamp-2 font-semibold break-words">{ev.title}</span>
								<span class="mt-1 block text-xs text-muted-foreground sm:text-sm">
									{ev.isAllDay && ev.end && Date.parse(ev.end) - Date.parse(ev.start) <= 86400000
										? weekday.format(date) + ' · All day'
										: formatEventDate(ev.start, ev.end, ev.isAllDay)}
								</span>
							</span>
							<span class="hidden min-w-0 items-center gap-2 text-sm text-muted-foreground md:flex">
								{#if birthday}<Cake class="shrink-0 text-birthday" size={17} />Birthday
								{:else if isGoogleHoliday(ev)}<TreePine
										class="shrink-0 text-primary"
										size={17}
									/><span class="truncate">{ev.calendarSummary}</span>
								{:else}<span
										class="size-2 shrink-0 rounded-full"
										style:background={ev.calendarColor}
									></span><span class="truncate">{ev.calendarSummary}</span>{/if}
							</span>
							<span class={['timer', { birthday }]}>{formatCompactCountdown(parts)}</span>
						</button>
						<button
							aria-label={(ev.isPinned ? 'Unpin ' : 'Pin ') + ev.title}
							disabled={!!pinningKey}
							onclick={() => togglePin(ev)}
							class="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-primary"
						>
							<Pin size={16} fill={ev.isPinned ? 'currentColor' : 'none'} />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</div>
<Dialog
	bind:open={dialogOpen}
	title={selectedEvent?.title}
	description={selectedEvent
		? formatEventDate(selectedEvent.start, selectedEvent.end, selectedEvent.isAllDay)
		: undefined}
>
	{#if selectedEvent}
		{const detailParts = $derived(
			formatCountdownParts(selectedEvent.start, selectedEvent.end, selectedEvent.isAllDay, nowMs)
		)}
		<div class="space-y-4">
			<div class="flex flex-wrap items-center gap-2">
				{#if selectedEvent.eventType === 'birthday'}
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

				<Badge variant="secondary" class="gap-1.5">
					<span class="size-2 rounded-full" style="background-color: {selectedEvent.calendarColor}"
					></span>
					{selectedEvent.calendarSummary}
				</Badge>
			</div>

			<div
				class="rounded-lg border bg-muted/40 px-4 py-3 font-mono text-xl font-semibold tabular-nums"
			>
				{#if detailParts.isOngoing}
					Happening now
				{:else if detailParts.isPast}
					Started
				{:else}
					{detailParts.days}d {pad2(detailParts.hours)}h {pad2(detailParts.minutes)}m {pad2(
						detailParts.seconds
					)}s
				{/if}
			</div>

			<div class="space-y-2 text-sm">
				<p class="text-muted-foreground">
					Account: <span class="font-medium text-foreground">{selectedEvent.accountEmail}</span>
				</p>

				{#if selectedEvent.location}
					<p class="flex items-start gap-2 text-muted-foreground">
						<MapPin class="mt-0.5 size-4 shrink-0" />
						<span class="text-foreground">{selectedEvent.location}</span>
					</p>
				{/if}

				{#if selectedEvent.description}
					<p
						class="max-h-40 overflow-y-auto rounded-lg border bg-muted/20 p-3 text-xs whitespace-pre-wrap text-muted-foreground"
					>
						{selectedEvent.description}
					</p>
				{/if}
			</div>

			<div class="flex flex-wrap items-center justify-between gap-2 pt-2">
				<Button
					variant="outline"
					size="sm"
					disabled={pinningKey === selectedEvent.key}
					onclick={() => selectedEvent && togglePin(selectedEvent)}
					class="gap-1.5"
				>
					{#if selectedEvent.isPinned}
						<PinOff class="size-3.5" />
						Unpin
					{:else}
						<Pin class="size-3.5" />
						Pin event
					{/if}
				</Button>

				{#if selectedEvent.htmlLink}
					<Button
						href={selectedEvent.htmlLink}
						target="_blank"
						rel="noopener noreferrer"
						size="sm"
						class="gap-1.5"
					>
						Open in Google Calendar
						<ExternalLink class="size-3.5" />
					</Button>
				{/if}
			</div>
		</div>
	{/if}
</Dialog>

{#if shareOpen}<ShareDialog
		bind:open={shareOpen}
		shares={data.shares}
		events={available}
		currentDays={days}
		currentHideHolidays={hideHolidays}
	/>
{/if}
{#if focusOpen}
	<FocusMode
		events={filteredEvents}
		startIndex={heroEvent ? Math.max(filteredEvents.indexOf(heroEvent), 0) : 0}
		{nowMs}
		title="Daylume Focus"
		onClose={() => (focusOpen = false)}
	/>
{/if}

<style>
	.feature {
		background: linear-gradient(110deg, #172f4d, #395d8e);
		border-radius: 20px;
		color: white;
		overflow: hidden;
	}
	:global(:is(.christmas, .tet)) .feature {
		background: var(--scene-color) var(--scene) right center / auto 100% no-repeat;
	}
	.feature-copy {
		padding: 30px 36px;
		overflow-wrap: anywhere;
		max-width: 55%;
	}
	.category {
		padding: 6px 12px;
		font-size: 14px;
		font-weight: 500;
		border-radius: 8px;
		color: var(--muted-foreground);
	}
	.category:hover,
	.date {
		background: var(--accent);
		color: var(--primary);
	}
	.category[aria-pressed='true'] {
		background: var(--primary);
		color: white;
	}
	.category span {
		margin-left: 3px;
		font-size: 12px;
		opacity: 0.85;
	}
	.row {
		display: grid;
		grid-template-columns: 48px minmax(0, 1fr) minmax(0, 26%) 155px;
		align-items: center;
		gap: 18px;
		flex: 1;
		min-width: 0;
		text-align: left;
		padding: 16px 20px;
	}
	.date {
		font-size: 11px;
		line-height: 1.2;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		text-align: center;
		border-radius: 11px;
		padding: 6px 0;
		font-weight: 600;
	}
	.date strong {
		display: block;
		font-size: 20px;
		letter-spacing: 0;
	}
	.timer {
		font-variant-numeric: tabular-nums;
		text-align: right;
		font-weight: 600;
	}
	.birthday {
		color: #b62460;
	}
	@media (min-width: 768px) and (max-width: 950px) {
		:global(:is(.christmas, .tet)) .feature-copy {
			background: linear-gradient(90deg, var(--scene-color) 66%, transparent);
			max-width: 66%;
			padding-right: 14%;
		}
	}
	@media (max-width: 767px) {
		.row {
			grid-template-columns: 42px minmax(0, 1fr) auto;
			padding: 14px 8px 14px 12px;
			gap: 10px;
			font-size: 14px;
		}
		.timer {
			font-size: 12px;
			max-width: 97px;
		}
		.category {
			font-size: 13px;
			padding: 6px 8px;
		}
		:global(:is(.christmas, .tet)) .feature {
			background-size: auto 140px;
			background-position: right bottom;
		}
		.feature-copy {
			max-width: none;
			padding: 20px;
			background: none;
		}
		:global(:is(.christmas, .tet)) .feature-copy {
			padding-bottom: 140px;
		}
	}
</style>
