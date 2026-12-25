import { integer, sqliteTable, text, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	email: text('email').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	name: text('name').notNull(),
	createdAt: integer('created_at').notNull(),
	updatedAt: integer('updated_at').notNull()
});

export const sessions = sqliteTable(
	'sessions',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: integer('expires_at').notNull()
	},
	(table) => [index('sessions_user_id_idx').on(table.userId)]
);

export const googleAccounts = sqliteTable(
	'google_accounts',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		googleSub: text('google_sub').notNull(),
		email: text('email').notNull(),
		displayName: text('display_name'),
		avatarUrl: text('avatar_url'),
		encryptedAccessToken: text('encrypted_access_token').notNull(),
		encryptedRefreshToken: text('encrypted_refresh_token'),
		tokenExpiresAt: integer('token_expires_at').notNull(),
		scope: text('scope'),
		needsReconnect: integer('needs_reconnect', { mode: 'boolean' }).notNull().default(false),
		createdAt: integer('created_at').notNull(),
		updatedAt: integer('updated_at').notNull()
	},
	(table) => [
		uniqueIndex('google_accounts_user_sub_idx').on(table.userId, table.googleSub),
		index('google_accounts_user_id_idx').on(table.userId)
	]
);

export const googleCalendars = sqliteTable(
	'google_calendars',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		googleAccountId: text('google_account_id')
			.notNull()
			.references(() => googleAccounts.id, { onDelete: 'cascade' }),
		calendarId: text('calendar_id').notNull(),
		summary: text('summary').notNull(),
		backgroundColor: text('background_color'),
		timeZone: text('time_zone'),
		isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
		isEnabled: integer('is_enabled', { mode: 'boolean' }).notNull().default(true),
		updatedAt: integer('updated_at').notNull()
	},
	(table) => [
		uniqueIndex('google_calendars_account_cal_idx').on(table.googleAccountId, table.calendarId),
		index('google_calendars_account_id_idx').on(table.googleAccountId)
	]
);

export const pinnedEvents = sqliteTable(
	'pinned_events',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		googleAccountId: text('google_account_id')
			.notNull()
			.references(() => googleAccounts.id, { onDelete: 'cascade' }),
		calendarId: text('calendar_id').notNull(),
		eventId: text('event_id').notNull(),
		createdAt: integer('created_at').notNull()
	},
	(table) => [
		uniqueIndex('pinned_events_unique_idx').on(
			table.userId,
			table.googleAccountId,
			table.calendarId,
			table.eventId
		),
		index('pinned_events_user_id_idx').on(table.userId)
	]
);

export const sharedCountdowns = sqliteTable(
	'shared_countdowns',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		slug: text('slug').notNull().unique(),
		title: text('title').notNull(),
		eventFilter: text('event_filter').notNull().default('all'),
		selectedKeys: text('selected_keys'),
		hideHolidays: integer('hide_holidays', { mode: 'boolean' }).notNull().default(false),
		days: integer('days').notNull().default(90),
		defaultMode: text('default_mode').notNull().default('focus'),
		isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
		createdAt: integer('created_at').notNull(),
		updatedAt: integer('updated_at').notNull()
	},
	(table) => [
		index('shared_countdowns_user_id_idx').on(table.userId),
		uniqueIndex('shared_countdowns_slug_idx').on(table.slug)
	]
);

export type UserRow = typeof users.$inferSelect;
export type GoogleAccountRow = typeof googleAccounts.$inferSelect;
export type GoogleCalendarRow = typeof googleCalendars.$inferSelect;
export type PinnedEventRow = typeof pinnedEvents.$inferSelect;
export type SharedCountdownRow = typeof sharedCountdowns.$inferSelect;
