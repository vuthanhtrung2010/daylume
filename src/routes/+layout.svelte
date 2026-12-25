<script lang="ts">
	import './layout.css';
	import { page } from '$app/state';
	import { Snowflake, LogOut, Users } from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button';
	import ThemeSwitcher from '#lib/components/ThemeSwitcher.svelte';

	let { data, children } = $props();

	import { onMount } from 'svelte';
	import { season, shareTheme } from '#lib/season';
	let automatic = $state(season(new Date()));
	const override = $derived(
		page.url.pathname.startsWith('/s/') ? shareTheme(page.url.searchParams.get('theme')) : 'auto'
	);
	const theme = $derived(override === 'auto' ? automatic : override);
	let winter = $derived(theme === 'christmas');
	let snow = $state(true);
	onMount(() => {
		const check = () => (automatic = season(new Date()));
		check();
		const timer = setInterval(check, 30000);
		try {
			snow = localStorage.getItem('daylume.snow') !== 'off';
		} catch {
			/* Storage unavailable */
		}
		return () => clearInterval(timer);
	});
	function toggleSnow() {
		snow = !snow;
		try {
			localStorage.setItem('daylume.snow', snow ? 'on' : 'off');
		} catch {
			/* Session only */
		}
	}
	let isAuthPage = $derived(
		page.url.pathname === '/login' ||
			page.url.pathname === '/signup' ||
			page.url.pathname.startsWith('/s/')
	);
</script>

<svelte:head>
	<link rel="icon" type="image/png" href="/favicon.png" />
	<link rel="apple-touch-icon" href="/daylume.png" />
	{#if !page.url.pathname.startsWith('/s/')}<title>Daylume — Google Calendar Countdowns</title>{/if}
</svelte:head>

<div class={['min-h-screen bg-background text-foreground', theme]}>
	{#if winter && snow}
		<div class="snow" aria-hidden="true">
			{#each Array.from({ length: 36 }, (_, i) => i) as i (i)}
				<span
					style:left={((i * 37) % 100) + '%'}
					style:animation-duration={12 + (i % 11) + 's'}
					style:animation-delay={-((i * 7.3) % 21) + 's'}
				>
					<Snowflake size={9 + (i % 10)} />
				</span>
			{/each}
		</div>
	{/if}
	{#if data.user && !isAuthPage}
		<header class="sticky top-0 z-40 border-b bg-card/85 backdrop-blur-md">
			<div
				class="mx-auto flex h-15 max-w-6xl items-center justify-between px-2 min-[360px]:px-4 sm:px-6"
			>
				<div class="flex items-center gap-1 md:gap-6">
					<a
						href="/"
						aria-label="Daylume"
						class="flex items-center gap-2 font-semibold tracking-tight text-foreground"
					>
						<img src="/daylume.png" alt="" class="rounded-lg" width="32" height="32" />
						<span class="hidden min-[520px]:inline">Daylume</span>
					</a>

					<nav class="flex items-center gap-1">
						<a
							href="/"
							class="rounded-md px-1 py-1.5 text-sm font-medium transition-colors min-[360px]:px-2 sm:px-3 {page
								.url.pathname === '/'
								? 'bg-accent text-accent-foreground'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
						>
							Countdowns
						</a>
						<a
							href="/accounts"
							class="inline-flex items-center gap-1.5 rounded-md px-1 py-1.5 text-sm font-medium transition-colors min-[360px]:px-2 sm:px-3 {page.url.pathname.startsWith(
								'/accounts'
							)
								? 'bg-accent text-accent-foreground'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
						>
							<Users class="hidden size-3.5 sm:block" />
							Accounts
						</a>
					</nav>
				</div>

				<div class="flex min-w-0 items-center gap-1 sm:gap-3">
					<ThemeSwitcher />
					{#if winter}
						<button
							class="snow-toggle rounded-lg p-2 hover:bg-accent"
							aria-label="Snowfall"
							aria-pressed={snow}
							title={snow ? 'Turn off snow' : 'Turn on snow'}
							onclick={toggleSnow}
						>
							<Snowflake size={18} />
						</button>
					{/if}
					<span class="flex min-w-0 items-center gap-2" title={data.user.name}>
						<span
							aria-hidden="true"
							class="relative mx-1 grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-accent text-xs font-semibold text-accent-foreground ring-1 ring-border sm:mx-0"
						>
							{data.initials}
							{#key data.avatarUrl}
								<img
									src={data.avatarUrl}
									width="32"
									height="32"
									alt=""
									referrerpolicy="no-referrer"
									class="absolute inset-0 size-full object-cover"
									onerror={(event) => event.currentTarget.setAttribute('hidden', '')}
								/>
							{/key}
						</span>
						<span class="max-w-48 truncate text-sm text-muted-foreground max-md:sr-only">
							{data.user.name}
						</span>
					</span>
					<form method="POST" action="/logout">
						<Button
							aria-label="Sign out"
							type="submit"
							variant="ghost"
							size="sm"
							class="gap-1.5 px-2"
						>
							<LogOut class="size-4" />
							<span class="hidden md:inline">Sign out</span>
						</Button>
					</form>
				</div>
			</div>
		</header>
	{/if}

	<main>
		{@render children()}
	</main>
</div>

<style>
	.snow {
		position: fixed;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 45;
		color: #8cbec9;
	}
	.snow span {
		position: absolute;
		top: -24px;
		opacity: 0.55;
		animation: fall linear infinite;
	}
	@keyframes fall {
		50% {
			transform: translate(32px, 52vh) rotate(110deg);
		}
		100% {
			transform: translate(-10px, calc(100vh + 40px)) rotate(220deg);
		}
	}
	.snow-toggle[aria-pressed='true'] {
		background: var(--accent);
		color: var(--primary);
	}
	@media (prefers-reduced-motion: reduce) {
		.snow,
		.snow-toggle {
			display: none;
		}
	}
</style>
