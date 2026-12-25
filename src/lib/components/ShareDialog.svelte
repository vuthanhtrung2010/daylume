<script lang="ts">
	import { shareThemes, type ShareTheme } from '#lib/season';
	import { deserialize } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import {
		Cake,
		Calendar,
		Check,
		Copy,
		ExternalLink,
		Link2,
		LoaderCircle,
		Plus,
		Trash2
	} from '@lucide/svelte';
	import { Badge } from '#lib/components/ui/badge';
	import { Button } from '#lib/components/ui/button';
	import { Dialog } from '#lib/components/ui/dialog';
	import { Input } from '#lib/components/ui/input';
	import { Label } from '#lib/components/ui/label';
	import { Switch } from '#lib/components/ui/switch';
	import type { CountdownEvent } from '#lib/countdown';
	import type { ShareConfig, ShareDefaultMode, ShareEventFilter } from '#lib/server/shares';

	type Props = {
		open?: boolean;
		shares: ShareConfig[];
		events: CountdownEvent[];
		currentDays: number;
		currentHideHolidays: boolean;
	};

	let {
		open = $bindable(false),
		shares: initialShares,
		events,
		currentDays,
		currentHideHolidays
	}: Props = $props();

	let shares = $derived(initialShares);
	let creating = $state(false);
	let busyId = $state<string | null>(null);
	let copiedId = $state<string | null>(null);
	let error = $state('');

	let title = $state('');
	let eventFilter = $state<ShareEventFilter>('all');
	let selectedKeys = $state<string[]>([]);
	let hideHolidays = $derived(currentHideHolidays);
	let days = $derived(currentDays);
	let defaultMode = $state<ShareDefaultMode>('focus');

	function toggleSelectedKey(key: string) {
		if (selectedKeys.includes(key)) {
			selectedKeys = selectedKeys.filter((k) => k !== key);
		} else {
			selectedKeys = [...selectedKeys, key];
		}
	}

	async function postAction(name: string, formData: FormData) {
		const res = await fetch(`/?/${name}`, {
			method: 'POST',
			body: formData
		});
		return deserialize(await res.text());
	}

	async function createShare(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		if (eventFilter === 'selected' && selectedKeys.length === 0) {
			error = 'Pick at least one event to include.';
			return;
		}
		creating = true;
		try {
			const formData = new FormData();
			formData.set('title', title);
			formData.set('eventFilter', eventFilter);
			formData.set('selectedKeys', JSON.stringify(selectedKeys));
			formData.set('hideHolidays', String(hideHolidays));
			formData.set('days', String(days));
			formData.set('defaultMode', defaultMode);

			const result = await postAction('createShare', formData);
			if (result.type === 'failure') {
				error = String(result.data?.error ?? 'Failed to create share link.');
				return;
			}
			title = '';
			selectedKeys = [];
			await invalidateAll();
		} catch {
			error = 'Failed to create share link.';
		} finally {
			creating = false;
		}
	}

	async function toggleActive(share: ShareConfig, nextActive: boolean) {
		busyId = share.id;
		try {
			const formData = new FormData();
			formData.set('id', share.id);
			formData.set('isActive', String(nextActive));
			const result = await postAction('toggleShare', formData);
			if (result.type === 'success') {
				await invalidateAll();
			}
		} finally {
			busyId = null;
		}
	}

	async function removeShare(id: string) {
		busyId = id;
		try {
			const formData = new FormData();
			formData.set('id', id);
			const result = await postAction('deleteShare', formData);
			if (result.type === 'success') {
				await invalidateAll();
			}
		} finally {
			busyId = null;
		}
	}

	let theme = $state<ShareTheme>('auto');
	function link(share: ShareConfig) {
		return '/s/' + share.slug + (theme === 'auto' ? '' : '?theme=' + theme);
	}
	async function copyUrl(share: ShareConfig) {
		const url = window.location.origin + link(share);
		try {
			await navigator.clipboard.writeText(url);
			copiedId = share.id;
			setTimeout(() => {
				if (copiedId === share.id) copiedId = null;
			}, 1800);
		} catch {
			prompt('Copy this share link:', url);
		}
	}

	function filterLabel(filter: ShareEventFilter): string {
		if (filter === 'birthday') return 'Birthdays';
		if (filter === 'event') return 'Events';
		if (filter === 'selected') return 'Selected';
		return 'All';
	}
</script>

<Dialog
	bind:open
	title="Share countdowns"
	description="Anyone with the link can see event titles, dates and locations."
	class="max-h-[88vh] max-w-xl overflow-y-auto max-sm:p-4"
>
	<div class="space-y-5">
		{#if error}
			<div
				class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
			>
				{error}
			</div>
		{/if}

		<!-- Create Form -->
		<form onsubmit={createShare} class="space-y-4 rounded-xl border bg-muted/25 p-4">
			<div class="space-y-1.5">
				<Label for="share-title">Title (optional)</Label>
				<Input
					id="share-title"
					bind:value={title}
					placeholder={eventFilter === 'birthday'
						? 'Upcoming Birthdays'
						: eventFilter === 'event'
							? 'Upcoming Events'
							: 'My Countdowns'}
				/>
			</div>

			<div class="space-y-1.5">
				<Label>Include events</Label>
				<div class="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
					{#each [{ id: 'all', label: 'All' }, { id: 'event', label: 'Events' }, { id: 'birthday', label: 'Birthdays' }, { id: 'selected', label: 'Pick...' }] as opt (opt.id)}
						<button
							type="button"
							onclick={() => (eventFilter = opt.id as ShareEventFilter)}
							class="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors {eventFilter ===
							opt.id
								? 'border-primary bg-primary text-primary-foreground'
								: 'bg-card text-foreground hover:bg-accent'}"
						>
							{opt.label}
						</button>
					{/each}
				</div>
			</div>

			{#if eventFilter === 'selected'}
				<div class="max-h-40 space-y-1 overflow-y-auto rounded-lg border bg-card p-2">
					{#if events.length === 0}
						<p class="px-2 py-3 text-center text-xs text-muted-foreground">No upcoming events.</p>
					{:else}
						{#each events as ev (ev.key)}
							<label
								class="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-xs hover:bg-accent"
							>
								<input
									type="checkbox"
									checked={selectedKeys.includes(ev.key)}
									onchange={() => toggleSelectedKey(ev.key)}
									class="rounded border-input"
								/>
								{#if ev.eventType === 'birthday'}
									<Cake class="size-3.5 shrink-0 text-birthday" />
								{:else}
									<Calendar class="size-3.5 shrink-0 text-muted-foreground" />
								{/if}
								<span class="truncate">{ev.title}</span>
							</label>
						{/each}
					{/if}
				</div>
			{/if}

			<div class="grid gap-3 sm:grid-cols-2">
				<div class="space-y-1.5">
					<Label for="share-days">Time range</Label>
					<select
						id="share-days"
						bind:value={days}
						class="h-9 w-full rounded-lg border border-input bg-card pr-8 pl-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
					>
						<option value={30}>Next 30 days</option>
						<option value={90}>Next 90 days</option>
						<option value={365}>Next 1 year</option>
					</select>
				</div>

				<div class="space-y-1.5">
					<Label for="share-mode">Default view</Label>
					<select
						id="share-mode"
						bind:value={defaultMode}
						class="h-9 w-full rounded-lg border border-input bg-card pr-8 pl-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
					>
						<option value="focus">Focus mode</option>
						<option value="board">List view</option><option value="gantt">Gantt timeline</option>
					</select>
				</div>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-3 pt-1">
				<label class="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
					<Switch bind:checked={hideHolidays} aria-label="Hide Google holidays" />
					Hide Google holidays
				</label>

				<Button type="submit" size="sm" disabled={creating} class="gap-1.5">
					{#if creating}
						<LoaderCircle class="size-3.5 animate-spin" />
						Creating...
					{:else}
						<Plus class="size-3.5" />
						Create link
					{/if}
				</Button>
			</div>
		</form>

		<!-- Existing Links -->
		<div class="space-y-2">
			<div class="flex items-center justify-between">
				<h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
					Your share links ({shares.length})
				</h4>
			</div>

			{#if shares.length === 0}
				<p class="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
					No share links yet. Create one above to share your countdowns.
				</p>
			{:else}
				<fieldset class="mb-4">
					<legend class="mb-2 text-sm font-medium">Theme for links you copy or open</legend>
					<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
						{#each Object.entries(shareThemes) as [key, label] (key)}
							<button
								class="rounded-lg border p-1 text-xs aria-pressed:ring-2 aria-pressed:ring-primary"
								aria-pressed={key === theme}
								onclick={() => {
									theme = key as ShareTheme;
									copiedId = null;
								}}
							>
								<span
									class="mb-1 block h-10 rounded-md bg-cover bg-right"
									style:background-image={key === 'auto'
										? 'linear-gradient(115deg,#116158,#202951,#a12632)'
										: 'url(/' +
											(key === 'default' ? 'dusk' : key === 'christmas' ? 'winter' : 'tet') +
											'.svg)'}
								></span>
								{label}
							</button>
						{/each}
					</div>
				</fieldset>
				<div class="space-y-2">
					{#each shares as share (share.id)}
						<div
							class="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
						>
							<div class="min-w-0 space-y-1">
								<div class="flex flex-wrap items-center gap-1.5">
									<Link2 class="size-3.5 shrink-0 text-muted-foreground" />
									<span class="truncate text-sm font-medium">{share.title}</span>
									<Badge variant="outline" class="px-1.5 py-0 text-[10px]">
										{filterLabel(share.eventFilter)}
									</Badge>
									<Badge variant="secondary" class="px-1.5 py-0 text-[10px]">
										{share.defaultMode === 'focus'
											? 'Focus'
											: share.defaultMode === 'gantt'
												? 'Gantt'
												: 'List'}
									</Badge>
								</div>
								<p class="truncate font-mono text-xs text-muted-foreground">
									{link(share)}
								</p>
							</div>

							<div class="flex shrink-0 items-center gap-1.5">
								<Switch
									checked={share.isActive}
									disabled={busyId === share.id}
									aria-label="Toggle {share.title} active"
									onCheckedChange={(checked) => toggleActive(share, checked)}
								/>
								<Button
									variant="outline"
									size="sm"
									onclick={() => copyUrl(share)}
									class="h-8 gap-1 px-2.5 text-xs"
								>
									{#if copiedId === share.id}
										<Check class="size-3.5 text-emerald-600" />
										Copied
									{:else}
										<Copy class="size-3.5" />
										Copy
									{/if}
								</Button>
								<Button
									href={link(share)}
									target="_blank"
									rel="noopener noreferrer"
									variant="ghost"
									size="icon"
									aria-label="Open share link"
									class="size-8"
								>
									<ExternalLink class="size-3.5" />
								</Button>
								<Button
									variant="ghost"
									size="icon"
									disabled={busyId === share.id}
									onclick={() => removeShare(share.id)}
									aria-label="Delete share link"
									class="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
								>
									<Trash2 class="size-3.5" />
								</Button>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</Dialog>
