CREATE TABLE `presence` (
	`id` text PRIMARY KEY NOT NULL,
	`last` integer NOT NULL,
	`pose` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `presence_last` ON `presence` (`last`);