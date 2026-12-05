export type EventInfo = {
  id: string;
  name: string;
  date: string;
  location: string;
  bannerImage: string | null;
  bannerImage2: string | null;
};
export type Customer = {
  id: string;
  name: string;
  advisor: string;
  investmentFee: number;
  gift: string;
  gift2: string;
  giftValue: number;
  status: string;
  note: string;
  mcRead: boolean;
  createdAt: Date;
  updatedAt: Date;
};
export type GiftTier = {
  id: string;
  minFee: number;
  maxFee: number;
  giftName: string;
  giftName2: string;
  giftValue: number;
  order: number;
};
export type DrawPrize = {
  id: string;
  name: string;
  quantity: number;
  gift: string;
  order: number;
};
export type LuckyDrawEvent = {
  id: string;
  name: string;
  date: string;
  location: string;
};
export type RemoteCommand = {
  id: string;
  command: string;
  payload: string;
  createdAt: Date;
};
export type AppConfig = {
  id: string;
  passwordHash: string | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
};
export type EventSnapshot = {
  id: string;
  name: string;
  date: string;
  location: string;
  savedAt: Date;
  totalCustomers: number;
  totalFee: number;
  totalGiftValue: number;
  customers: EventSnapshotCustomer[];
};
export type EventSnapshotCustomer = {
  id: string;
  snapshotId: string;
  name: string;
  advisor: string;
  investmentFee: number;
  gift: string;
  giftValue: number;
  gift2: string;
  status: string;
  note: string;
  createdAt: Date;
};

export const modelMetadata = {
  "eventInfo": {
    "table": "EventInfo",
    "cols": [
      "id",
      "name",
      "date",
      "location",
      "bannerImage",
      "bannerImage2"
    ],
    "dates": [],
    "bools": []
  },
  "customer": {
    "table": "Customer",
    "cols": [
      "id",
      "name",
      "advisor",
      "investmentFee",
      "gift",
      "giftValue",
      "gift2",
      "status",
      "note",
      "mcRead",
      "createdAt",
      "updatedAt"
    ],
    "dates": [
      "createdAt",
      "updatedAt"
    ],
    "bools": [
      "mcRead"
    ]
  },
  "giftTier": {
    "table": "GiftTier",
    "cols": [
      "id",
      "minFee",
      "maxFee",
      "giftName",
      "giftName2",
      "giftValue",
      "order"
    ],
    "dates": [],
    "bools": []
  },
  "drawPrize": {
    "table": "DrawPrize",
    "cols": [
      "id",
      "name",
      "quantity",
      "gift",
      "order"
    ],
    "dates": [],
    "bools": []
  },
  "luckyDrawEvent": {
    "table": "LuckyDrawEvent",
    "cols": [
      "id",
      "name",
      "date",
      "location"
    ],
    "dates": [],
    "bools": []
  },
  "remoteCommand": {
    "table": "RemoteCommand",
    "cols": [
      "id",
      "command",
      "payload",
      "createdAt"
    ],
    "dates": [
      "createdAt"
    ],
    "bools": []
  },
  "appConfig": {
    "table": "AppConfig",
    "cols": [
      "id",
      "passwordHash",
      "failedLoginAttempts",
      "lockedUntil"
    ],
    "dates": [
      "lockedUntil"
    ],
    "bools": []
  },
  "eventSnapshot": {
    "table": "EventSnapshot",
    "cols": [
      "id",
      "name",
      "date",
      "location",
      "savedAt",
      "totalCustomers",
      "totalFee",
      "totalGiftValue"
    ],
    "dates": [
      "savedAt"
    ],
    "bools": []
  },
  "eventSnapshotCustomer": {
    "table": "EventSnapshotCustomer",
    "cols": [
      "id",
      "snapshotId",
      "name",
      "advisor",
      "investmentFee",
      "gift",
      "giftValue",
      "gift2",
      "status",
      "note",
      "createdAt"
    ],
    "dates": [
      "createdAt"
    ],
    "bools": []
  }
} as const;
