<script lang="ts">
	import { Switch as SwitchPrimitive } from 'bits-ui';
	import { cn } from '#lib/utils';

	type Props = {
		checked?: boolean;
		disabled?: boolean;
		class?: string;
		id?: string;
		name?: string;
		onCheckedChange?: (checked: boolean) => void;
		'aria-label'?: string;
	};

	let {
		checked = $bindable(false),
		disabled = false,
		class: className = '',
		id,
		name,
		onCheckedChange,
		'aria-label': ariaLabel
	}: Props = $props();
</script>

<SwitchPrimitive.Root
	data-slot="switch"
	bind:checked
	{disabled}
	{id}
	{name}
	{onCheckedChange}
	aria-label={ariaLabel}
	class={cn(
		'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input',
		className
	)}
>
	<SwitchPrimitive.Thumb
		data-slot="switch-thumb"
		class={cn(
			'pointer-events-none block size-4 rounded-full bg-card shadow-sm ring-0 transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0'
		)}
	/>
</SwitchPrimitive.Root>
