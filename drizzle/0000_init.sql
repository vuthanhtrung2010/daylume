CREATE TABLE IF NOT EXISTS `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS `users_email_unique` ON `users` (`email`);

CREATE TABLE IF NOT EXISTS `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE INDEX IF NOT EXISTS `sessions_user_id_idx` ON `sessions` (`user_id`);

CREATE TABLE IF NOT EXISTS `google_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`google_sub` text NOT NULL,
	`email` text NOT NULL,
	`display_name` text,
	`avatar_url` text,
	`encrypted_access_token` text NOT NULL,
	`encrypted_refresh_token` text,
	`token_expires_at` integer NOT NULL,
	`scope` text,
	`needs_reconnect` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX IF NOT EXISTS `google_accounts_user_sub_idx` ON `google_accounts` (`user_id`, `google_sub`);
CREATE INDEX IF NOT EXISTS `google_accounts_user_id_idx` ON `google_accounts` (`user_id`);

CREATE TABLE IF NOT EXISTS `google_calendars` (
	`id` text PRIMARY KEY NOT NULL,
	`google_account_id` text NOT NULL,
	`calendar_id` text NOT NULL,
	`summary` text NOT NULL,
	`background_color` text,
	`time_zone` text,
	`is_primary` integer DEFAULT 0 NOT NULL,
	`is_enabled` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`google_account_id`) REFERENCES `google_accounts`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX IF NOT EXISTS `google_calendars_account_cal_idx` ON `google_calendars` (`google_account_id`, `calendar_id`);
CREATE INDEX IF NOT EXISTS `google_calendars_account_id_idx` ON `google_calendars` (`google_account_id`);

CREATE TABLE IF NOT EXISTS `pinned_events` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`google_account_id` text NOT NULL,
	`calendar_id` text NOT NULL,
	`event_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`google_account_id`) REFERENCES `google_accounts`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX IF NOT EXISTS `pinned_events_unique_idx` ON `pinned_events` (`user_id`, `google_account_id`, `calendar_id`, `event_id`);
CREATE INDEX IF NOT EXISTS `pinned_events_user_id_idx` ON `pinned_events` (`user_id`);
