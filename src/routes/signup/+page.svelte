<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { LoaderCircle } from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button';
	import {
		Card,
		CardContent,
		CardDescription,
		CardFooter,
		CardHeader,
		CardTitle
	} from '#lib/components/ui/card';
	import { Input } from '#lib/components/ui/input';
	import { Label } from '#lib/components/ui/label';
	import ThemeSwitcher from '#lib/components/ThemeSwitcher.svelte';

	let { form } = $props();
	let submitting = $state(false);
</script>

<div class="relative flex min-h-screen items-center justify-center px-4 py-12">
	<div class="absolute top-4 right-4">
		<ThemeSwitcher />
	</div>
	<div class="w-full max-w-md space-y-6">
		<div class="flex flex-col items-center gap-2 text-center">
			<img src="/daylume.png" alt="" class="rounded-lg" width="44" height="44" />
			<h1 class="text-2xl font-semibold tracking-tight">Daylume</h1>
			<p class="text-sm text-muted-foreground">
				Merge multiple Google accounts into one countdown dashboard.
			</p>
		</div>

		<Card>
			<CardHeader>
				<CardTitle class="text-xl">Create an account</CardTitle>
				<CardDescription>Your password is securely hashed with bcrypt.</CardDescription>
			</CardHeader>

			<form
				method="POST"
				{@attach fromAction(enhance, () => () => {
					submitting = true;
					return async ({ update }) => {
						submitting = false;
						await update();
					};
				})}
			>
				<CardContent class="space-y-4">
					{#if form?.error}
						<div
							class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
						>
							{form.error}
						</div>
					{/if}

					<div class="space-y-1.5">
						<Label for="name">Name</Label>
						<Input
							id="name"
							name="name"
							type="text"
							autocomplete="name"
							required
							value={form?.name ?? ''}
							placeholder="Alex Rivera"
						/>
					</div>

					<div class="space-y-1.5">
						<Label for="email">Email</Label>
						<Input
							id="email"
							name="email"
							type="email"
							autocomplete="email"
							required
							value={form?.email ?? ''}
							placeholder="you@example.com"
						/>
					</div>

					<div class="space-y-1.5">
						<Label for="password">Password</Label>
						<Input
							id="password"
							name="password"
							type="password"
							autocomplete="new-password"
							minlength={8}
							required
							placeholder="At least 8 characters"
						/>
					</div>

					<div class="space-y-1.5">
						<Label for="confirmPassword">Confirm password</Label>
						<Input
							id="confirmPassword"
							name="confirmPassword"
							type="password"
							autocomplete="new-password"
							minlength={8}
							required
							placeholder="Re-enter your password"
						/>
					</div>
				</CardContent>

				<CardFooter class="flex flex-col gap-3">
					<Button type="submit" class="w-full" disabled={submitting}>
						{#if submitting}
							<LoaderCircle class="size-4 animate-spin" />
							Creating account...
						{:else}
							Sign up
						{/if}
					</Button>
					<p class="text-center text-sm text-muted-foreground">
						Already have an account?
						<a href="/login" class="font-medium text-foreground underline-offset-4 hover:underline">
							Sign in
						</a>
					</p>
				</CardFooter>
			</form>
		</Card>
	</div>
</div>
