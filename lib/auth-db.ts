import { db } from './db';
export async function ensureAuthTable(){await db.$executeRawUnsafe("INSERT INTO AppConfig (id) VALUES ('default') ON CONFLICT(id) DO NOTHING");}
