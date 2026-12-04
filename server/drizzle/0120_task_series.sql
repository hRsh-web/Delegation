CREATE TABLE `TaskSeries` (
	`id` varchar(191) NOT NULL,
	`createdById` varchar(191) NOT NULL,
	`rule` json NOT NULL,
	`summary` varchar(255) NOT NULL,
	`dueTime` varchar(5) NOT NULL,
	`endsOn` varchar(10) NOT NULL,
	`template` json NOT NULL,
	`cancelledAt` datetime,
	`cancelledById` varchar(191),
	`createdAt` datetime NOT NULL,
	`updatedAt` datetime NOT NULL,
	CONSTRAINT `TaskSeries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `TaskSeries_createdById_idx` ON `TaskSeries` (`createdById`);
--> statement-breakpoint
CREATE INDEX `TaskSeries_cancelledAt_endsOn_idx` ON `TaskSeries` (`cancelledAt`,`endsOn`);
--> statement-breakpoint
ALTER TABLE `TaskSeries` ADD CONSTRAINT `TaskSeries_createdById_User_id_fk` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `TaskSeries` ADD CONSTRAINT `TaskSeries_cancelledById_User_id_fk` FOREIGN KEY (`cancelledById`) REFERENCES `User`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE `TaskSeriesOccurrence` (
	`id` varchar(191) NOT NULL,
	`seriesId` varchar(191) NOT NULL,
	`occurrenceDate` varchar(10) NOT NULL,
	`dueDate` datetime NOT NULL,
	`status` enum('claimed','created','failed') NOT NULL DEFAULT 'claimed',
	`taskId` varchar(191),
	`error` varchar(500),
	`createdAt` datetime NOT NULL,
	`updatedAt` datetime NOT NULL,
	CONSTRAINT `TaskSeriesOccurrence_id` PRIMARY KEY(`id`),
	CONSTRAINT `TaskSeriesOccurrence_seriesId_occurrenceDate_key` UNIQUE(`seriesId`,`occurrenceDate`)
);
--> statement-breakpoint
CREATE INDEX `TaskSeriesOccurrence_status_dueDate_idx` ON `TaskSeriesOccurrence` (`status`,`dueDate`);
--> statement-breakpoint
ALTER TABLE `TaskSeriesOccurrence` ADD CONSTRAINT `TaskSeriesOccurrence_seriesId_TaskSeries_id_fk` FOREIGN KEY (`seriesId`) REFERENCES `TaskSeries`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `TaskSeriesOccurrence` ADD CONSTRAINT `TaskSeriesOccurrence_taskId_Task_id_fk` FOREIGN KEY (`taskId`) REFERENCES `Task`(`id`) ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `Task` ADD `seriesId` varchar(191);
--> statement-breakpoint
CREATE INDEX `Task_seriesId_idx` ON `Task` (`seriesId`);
--> statement-breakpoint
ALTER TABLE `Task` ADD CONSTRAINT `Task_seriesId_TaskSeries_id_fk` FOREIGN KEY (`seriesId`) REFERENCES `TaskSeries`(`id`) ON DELETE set null ON UPDATE no action;
