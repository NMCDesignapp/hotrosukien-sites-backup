CREATE INDEX `customer_createdAt_idx` ON `Customer` (`createdAt`);--> statement-breakpoint
CREATE INDEX `eventsnapshot_savedAt_idx` ON `EventSnapshot` (`savedAt`);--> statement-breakpoint
CREATE INDEX `eventsnapshotcustomer_snapshotId_idx` ON `EventSnapshotCustomer` (`snapshotId`);--> statement-breakpoint
CREATE INDEX `remotecommand_createdAt_idx` ON `RemoteCommand` (`createdAt`);--> statement-breakpoint
CREATE INDEX `event_ops_undo_created_at_idx` ON `event_ops_undo` (`created_at`);--> statement-breakpoint
CREATE INDEX `lucky_draw_winner_created_at_idx` ON `lucky_draw_winner` (`created_at`);--> statement-breakpoint
CREATE INDEX `recruitment_candidate_created_at_idx` ON `recruitment_candidate` (`created_at`);