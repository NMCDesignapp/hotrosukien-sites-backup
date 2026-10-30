-- AppConfig table: stores hashed master password
CREATE TABLE "AppConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "passwordHash" TEXT,
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    CONSTRAINT "AppConfig_pkey" PRIMARY KEY ("id")
);

INSERT INTO "AppConfig" ("id") VALUES ('default');

-- EventSnapshot table: immutable snapshots of an event
CREATE TABLE "EventSnapshot" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalCustomers" INTEGER NOT NULL DEFAULT 0,
    "totalFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalGiftValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "EventSnapshot_pkey" PRIMARY KEY ("id")
);

-- EventSnapshotCustomer table: customers belonging to a snapshot
CREATE TABLE "EventSnapshotCustomer" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "advisor" TEXT NOT NULL DEFAULT '',
    "investmentFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gift" TEXT NOT NULL DEFAULT '',
    "giftValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'Chưa nhận quà',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventSnapshotCustomer_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "EventSnapshotCustomer" ADD CONSTRAINT "EventSnapshotCustomer_snapshotId_fkey"
    FOREIGN KEY ("snapshotId") REFERENCES "EventSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "EventSnapshotCustomer_snapshotId_idx" ON "EventSnapshotCustomer"("snapshotId");
