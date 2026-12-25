<script lang="ts">
	import { deserialize } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import {
		AlertTriangle,
		CheckCircle2,
		Plus,
		RefreshCw,
		Trash2,
		CalendarDays
	} from '@lucide/svelte';
	import { Badge } from '#lib/components/ui/badge';
	import { Button } from '#lib/components/ui/button';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '#lib/components/ui/card';
	import { Switch } from '#lib/components/ui/switch';

	let { data } = $props();

	let busyAccountId = $state<string | null>(null);
	let busyCalendarId = $state<string | null>(null);
	let feedback = $state<{ type: 'success' | 'error'; text: string } | null>(null);

	const oauthErrorMessages: Record<string, string> = {
		invalid_oauth_state: 'OAuth verification expired or failed. Please try connecting again.',
		missing_oauth_config: 'Google OAuth environment variables are not configured on the server.',
		oauth_exchange_failed: 'Could not complete sign-in with Google. Please try again.',
		access_denied: 'Google sign-in was cancelled.'
	};

	async function toggleCalendar(calendarId: string, nextChecked: boolean) {
		busyCalendarId = calendarId;
		feedback = null;
		try {
			const formData = new FormData();
			formData.set('calendarId', calendarId);
			formData.set('isEnabled', String(nextChecked));
			const res = await fetch('/accounts?/toggleCalendar', {
				method: 'POST',
				body: formData
			});
			const result = deserialize(await res.text());
			if (result.type !== 'success') {
				feedback = { type: 'error', text: 'Failed to update calendar visibility.' };
				return;
			}
			await invalidateAll();
		} finally {
			busyCalendarId = null;
		}
	}

	async function syncCalendars(accountId: string, email: string) {
		busyAccountId = accountId;
		feedback = null;
		try {
			const formData = new FormData();
			formData.set('accountId', accountId);
			const res = await fetch('/accounts?/syncCalendars', {
				method: 'POST',
				body: formData
			});
			const result = deserialize(await res.text());
			if (result.type !== 'success') {
				const errText = result.type === 'failure' ? String(result.data?.error ?? '') : '';
				feedback = {
					type: 'error',
					text: errText || `Failed to refresh calendars for ${email}.`
				};
				return;
			}
			feedback = { type: 'success', text: `Synced calendar list for ${email}.` };
			await invalidateAll();
		} finally {
			busyAccountId = null;
		}
	}

	async function disconnectAccount(accountId: string, email: string) {
		if (!confirm(`Disconnect ${email}? Its calendars and pinned events will be removed.`)) {
			return;
		}
		busyAccountId = accountId;
		feedback = null;
		try {
			const formData = new FormData();
			formData.set('accountId', accountId);
			const res = await fetch('/accounts?/disconnect', {
				method: 'POST',
				body: formData
			});
			const result = deserialize(await res.text());
			if (result.type !== 'success') {
				feedback = { type: 'error', text: `Failed to disconnect ${email}.` };
				return;
			}
			feedback = { type: 'success', text: `Disconnected ${email}.` };
			await invalidateAll();
		} finally {
			busyAccountId = null;
		}
	}
</script>

<div class="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Google Accounts</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				Connect multiple Google accounts and choose which calendars to merge into your countdowns.
			</p>
		</div>

		<Button href="/auth/google" class="gap-1.5">
			<Plus class="size-4" />
			Connect Google Account
		</Button>
	</div>

	{#if data.welcome}
		<div class="flex items-start gap-3 rounded-xl border border-ring/30 bg-accent/60 p-4 text-sm">
			<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" />
			<div>
				<p class="font-medium">Welcome to Daylume!</p>
				<p class="text-muted-foreground">
					Connect your first Google account below to start tracking events and birthdays.
				</p>
			</div>
		</div>
	{/if}

	{#if data.connected}
		<div class="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
			<CheckCircle2 class="size-4 shrink-0 text-emerald-600" />
			Connected <strong>{data.connected}</strong> and synced its calendars.
		</div>
	{/if}

	{#if data.oauthError}
		<div class="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
			<AlertTriangle class="size-4 shrink-0" />
			{oauthErrorMessages[data.oauthError] ?? `Google OAuth error: ${data.oauthError}`}
		</div>
	{/if}

	{#if !data.oauthConfigured}
		<div class="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-50 p-4 text-sm text-amber-950">
			<AlertTriangle class="mt-0.5 size-4 shrink-0 text-amber-600" />
			<div>
				<p class="font-medium">Google OAuth credentials missing</p>
				<p class="text-amber-800">
					Set <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>, and
					<code>TOKEN_ENCRYPTION_KEY</code> in your Worker secrets / <code>.dev.vars</code> to link accounts.
				</p>
			</div>
		</div>
	{/if}

	{#if feedback}
		<div
			class="rounded-xl border px-4 py-3 text-sm {feedback.type === 'success'
				? 'border-emerald-500/30 bg-emerald-50 text-emerald-900'
				: 'border-destructive/30 bg-destructive/10 text-destructive'}"
		>
			{feedback.text}
		</div>
	{/if}

	{#if data.accounts.length === 0}
		<Card class="border-dashed">
			<CardContent class="flex flex-col items-center justify-center gap-4 py-14 text-center">
				<span class="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
					<CalendarDays class="size-6" />
				</span>
				<div class="space-y-1">
					<h2 class="text-lg font-medium">No Google accounts connected yet</h2>
					<p class="max-w-sm text-sm text-muted-foreground">
						Link personal, work, or family Google accounts. OAuth tokens are encrypted and stored in D1.
					</p>
				</div>
				<Button href="/auth/google" class="gap-1.5">
					<Plus class="size-4" />
					Connect Google Account
				</Button>
			</CardContent>
		</Card>
	{:else}
		<div class="space-y-4">
			{#each data.accounts as account (account.id)}
				<Card>
					<CardHeader class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
						<div class="flex items-center gap-3">
							{#if account.avatarUrl}
								<img
									src={account.avatarUrl}
									alt={account.displayName ?? account.email}
									class="size-10 rounded-full border object-cover"
									referrerpolicy="no-referrer"
								/>
							{:else}
								<div class="flex size-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
									{account.email.slice(0, 1).toUpperCase()}
								</div>
							{/if}

							<div>
								<div class="flex flex-wrap items-center gap-2">
									<CardTitle class="text-base">{account.displayName ?? account.email}</CardTitle>
									{#if account.needsReconnect}
										<Badge variant="destructive">Needs reconnect</Badge>
									{/if}
								</div>
								<CardDescription>{account.email}</CardDescription>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2">
							{#if account.needsReconnect}
								<Button
									href={`/auth/google?login_hint=${encodeURIComponent(account.email)}`}
									size="sm"
								>
									Reconnect
								</Button>
							{/if}
							<Button
								variant="outline"
								size="sm"
								disabled={busyAccountId === account.id}
								onclick={() => syncCalendars(account.id, account.email)}
								class="gap-1.5"
							>
								<RefreshCw class="size-3.5 {busyAccountId === account.id ? 'animate-spin' : ''}" />
								Sync list
							</Button>
							<Button
								variant="ghost"
								size="sm"
								disabled={busyAccountId === account.id}
								onclick={() => disconnectAccount(account.id, account.email)}
								class="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
							>
								<Trash2 class="size-3.5" />
								Disconnect
							</Button>
						</div>
					</CardHeader>

					<CardContent>
						{#if account.calendars.length === 0}
							<p class="text-sm text-muted-foreground">No calendars found for this account.</p>
						{:else}
							<div class="divide-y rounded-lg border">
								{#each account.calendars as cal (cal.id)}
									<div class="flex items-center justify-between gap-4 px-4 py-3">
										<div class="flex min-w-0 items-center gap-3">
											<span
												class="size-3 shrink-0 rounded-full"
												style="background-color: {cal.backgroundColor ?? '#3b82f6'}"
											></span>
											<div class="min-w-0">
												<div class="flex items-center gap-2">
													<span class="truncate text-sm font-medium">{cal.summary}</span>
													{#if cal.isPrimary}
														<Badge variant="secondary" class="px-1.5 py-0 text-[10px]">
															Primary
														</Badge>
													{/if}
												</div>
												{#if cal.timeZone}
													<p class="truncate text-xs text-muted-foreground">{cal.timeZone}</p>
												{/if}
											</div>
										</div>

										<Switch
											checked={cal.isEnabled}
											disabled={busyCalendarId === cal.id}
											aria-label="Toggle {cal.summary}"
											onCheckedChange={(checked) => toggleCalendar(cal.id, checked)}
										/>
									</div>
								{/each}
							</div>
						{/if}
					</CardContent>
				</Card>
			{/each}
		</div>
	{/if}
</div>
