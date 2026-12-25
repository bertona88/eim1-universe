CREATE TABLE `travelers` (
	`id` text PRIMARY KEY NOT NULL,
	`lease` text NOT NULL,
	`expires` integer NOT NULL,
	`keep` integer NOT NULL,
	`turn` integer NOT NULL,
	`state` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `travelers_lease_unique` ON `travelers` (`lease`);--> statement-breakpoint
CREATE INDEX `traveler_expiry` ON `travelers` (`expires`);--> statement-breakpoint
CREATE INDEX `guest_cleanup` ON `travelers` (`keep`,`expires`);--> statement-breakpoint
CREATE TABLE `verses` (
	`owner` text PRIMARY KEY NOT NULL,
	`invite` text NOT NULL,
	`first` integer NOT NULL,
	`second` integer NOT NULL,
	`updated` integer NOT NULL,
	`companion` text,
	`gift` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `verses_invite_unique` ON `verses` (`invite`);--> statement-breakpoint
CREATE INDEX `verse_age` ON `verses` (`updated`);--> statement-breakpoint
CREATE INDEX `verse_companion` ON `verses` (`companion`);--> statement-breakpoint
CREATE TABLE `arrival_windows` (
	`bucket` text PRIMARY KEY NOT NULL,
	`until` integer NOT NULL,
	`hits` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `window_age` ON `arrival_windows` (`until`);