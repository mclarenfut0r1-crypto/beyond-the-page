CREATE TABLE `classroomClasses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`creatorId` int NOT NULL,
	`code` varchar(32) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `classroomClasses_id` PRIMARY KEY(`id`),
	CONSTRAINT `classroomClasses_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `classroomMembers` (
	`classId` int NOT NULL,
	`userId` int NOT NULL,
	`role` enum('teacher','student') NOT NULL,
	CONSTRAINT `classroomMembers_classId_userId_pk` PRIMARY KEY(`classId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `classroomNotes` (
	`ownerId` int NOT NULL,
	`id` varchar(100) NOT NULL,
	`sourceKey` varchar(200) NOT NULL,
	`quote` text NOT NULL,
	`text` text NOT NULL,
	`themes` json NOT NULL,
	`at` bigint,
	`location` varchar(300) NOT NULL,
	`visibility` enum('private','class','public') NOT NULL DEFAULT 'private',
	`classId` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `classroomNotes_ownerId_id_pk` PRIMARY KEY(`ownerId`,`id`)
);
--> statement-breakpoint
CREATE TABLE `classroomSubmissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`classId` int NOT NULL,
	`studentId` int NOT NULL,
	`mode` enum('daily','short','understanding','exam') NOT NULL,
	`taskKey` varchar(160) NOT NULL,
	`question` text NOT NULL,
	`response` text NOT NULL,
	`practiceDate` date NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `classroomSubmissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `classroom_submission_logical_key` UNIQUE(`classId`,`studentId`,`taskKey`,`practiceDate`)
);
--> statement-breakpoint
ALTER TABLE `classroomClasses` ADD CONSTRAINT `classroomClasses_creatorId_users_id_fk` FOREIGN KEY (`creatorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `classroomMembers` ADD CONSTRAINT `classroomMembers_classId_classroomClasses_id_fk` FOREIGN KEY (`classId`) REFERENCES `classroomClasses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `classroomMembers` ADD CONSTRAINT `classroomMembers_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `classroomNotes` ADD CONSTRAINT `classroomNotes_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `classroomNotes` ADD CONSTRAINT `classroomNotes_classId_classroomClasses_id_fk` FOREIGN KEY (`classId`) REFERENCES `classroomClasses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `classroomSubmissions` ADD CONSTRAINT `classroom_submission_membership_fk` FOREIGN KEY (`classId`,`studentId`) REFERENCES `classroomMembers`(`classId`,`userId`) ON DELETE no action ON UPDATE no action;