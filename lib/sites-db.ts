import { env } from 'cloudflare:workers';
import { modelMetadata, type Customer, type EventInfo, type GiftTier, type DrawPrize, type LuckyDrawEvent, type RemoteCommand, type AppConfig, type EventSnapshot, type EventSnapshotCustomer } from './db-models';

// Resolve the binding inside the current request; never retain request-owned I/O.
export function database(): D1Database {
  const binding = (env as unknown as { DB?: D1Database }).DB;
  if (!binding) throw new Error('Chưa kết nối cơ sở dữ liệu Sites');
  return binding;
}
const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';
const value = (v: unknown): any => v instanceof Date ? v.toISOString() : typeof v === 'boolean' ? Number(v) : v;
export const nowSql = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
// Compatibility for retained parameterized queries. Schema is migration-owned.
function sqlite(sql: string) {
  if (/^\s*(CREATE|ALTER|DROP)\b/i.test(sql)) throw new Error('Schema changes require a migration');
  return sql.replace(/NOW\(\)\s*\+\s*INTERVAL\s*'30 minutes'/gi,"strftime('%Y-%m-%dT%H:%M:%fZ','now','+30 minutes')")
    .replace(/NOW\(\)/gi, nowSql).replace(/::bigint/gi, '').replace(/\s+FOR (UPDATE|SHARE)\b/gi, '');
}
export function statement(sql: string, params: unknown[] = []) {
  return database().prepare(sqlite(sql)).bind(...params.map(value));
}
export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await statement(sql, params).all<T>()).results;
}
export async function batch(statements: D1PreparedStatement[]) {
  return statements.length ? database().batch(statements) : [];
}
function whereSql(where: Record<string, any> | undefined, params: unknown[]): string {
  if (!where) return '';
  const clauses: string[] = [];
  for (const [key, v] of Object.entries(where)) {
    if (v === undefined) continue;
    const col = quote(key);
    if (v === null) {clauses.push(`${col} IS NULL`);continue;}
    if (v instanceof Date || typeof v !== 'object') {clauses.push(`${col} = ?`);params.push(v);continue;}
    for (const [op, operand] of Object.entries(v)) {
      if (op === 'in' || op === 'notIn') {
        const list=operand as unknown[];
        clauses.push(list.length ? `${col} ${op === 'notIn' ? 'NOT IN' : 'IN'} (${list.map(()=>'?').join(',')})` : op==='in'?'0':'1');
        params.push(...list);
      } else {
        const operators: Record<string,string>={not:'!=',gte:'>=',gt:'>',lte:'<=',lt:'<',equals:'='};
        if(!operators[op])throw new Error('Unsupported filter: '+op);
        clauses.push(operand===null?`${col} IS NOT NULL`:`${col} ${operators[op]} ?`);if(operand!==null)params.push(operand);
      }
    }
  }
  return clauses.length ? ' WHERE '+clauses.join(' AND ') : '';
}
type ModelName=keyof typeof modelMetadata;
function delegate<T>(key: ModelName) {
  const meta=modelMetadata[key];const table=quote(meta.table);
  const hydrate=(row:any):T => {
    for(const field of meta.dates)if(row[field]!=null)row[field]=new Date(row[field]);
    for(const field of meta.bools)row[field]=Boolean(row[field]);
    return row;
  };
  const dataColumns=(data:Record<string,any>)=>Object.entries(data).filter(([k,v])=>(meta.cols as readonly string[]).includes(k)&&v!==undefined);
  const insertStatement=(data:Record<string,any>, suffix='')=> {
    const prepared:Record<string,any>={id:crypto.randomUUID(),...data};
    if((meta.cols as readonly string[]).includes('updatedAt'))prepared.updatedAt=new Date();
    const columns=dataColumns(prepared);
    return statement(`INSERT INTO ${table} (${columns.map(([k])=>quote(k)).join(',')}) VALUES (${columns.map(()=>'?').join(',')}) ${suffix}`,columns.map(([,v])=>v));
  };
  const api={
    insertStatement,
    async findMany(args:any={}):Promise<T[]> {
      const params:unknown[]=[];let sql=`SELECT * FROM ${table}`+whereSql(args.where,params);
      if(args.orderBy){const order=Array.isArray(args.orderBy)?args.orderBy:[args.orderBy];sql+=' ORDER BY '+order.flatMap((o:any)=>Object.entries(o).map(([k,v])=>quote(k)+(v==='desc'?' DESC':' ASC'))).join(',');}
      if(args.take!==undefined){sql+=' LIMIT ?';params.push(args.take);}
      const rows=(await query<any>(sql,params)).map(hydrate);
      if(key==='eventSnapshot'&&args.include?.customers){for(const row of rows as any[]){row.customers=await db.eventSnapshotCustomer.findMany({where:{snapshotId:row.id},...(args.include.customers===true?{}:args.include.customers)});}}
      return rows;
    },
    async findUnique(args:any):Promise<T|null> {return (await api.findMany({...args,take:1}))[0]??null;},
    async create(args:any):Promise<T> {
      if(args.data.customers)throw new Error('Use atomic event archive for nested records');
      const result=await insertStatement(args.data,'RETURNING *').first<any>();return hydrate(result);
    },
    async update(args:any):Promise<T> {
      const data={...args.data};if((meta.cols as readonly string[]).includes('updatedAt'))data.updatedAt=new Date();
      const columns=dataColumns(data);const params=columns.map(([,v])=>v);const filter=whereSql(args.where,params);
      if(!columns.length){const row=await api.findUnique(args);if(!row)throw new Error('Record not found');return row;}
      const row=await statement(`UPDATE ${table} SET ${columns.map(([k])=>quote(k)+' = ?').join(',')}${filter} RETURNING *`,params).first<any>();
      if(!row)throw new Error('Record not found');return hydrate(row);
    },
    async upsert(args:any):Promise<T> {
      const columns=dataColumns(args.update);
      const suffix=columns.length?'ON CONFLICT(id) DO UPDATE SET '+columns.map(([k])=>quote(k)+' = ?').join(','):'ON CONFLICT(id) DO NOTHING';
      const prepared:Record<string,any>={id:crypto.randomUUID(),...args.create};if((meta.cols as readonly string[]).includes('updatedAt'))prepared.updatedAt=new Date();
      const inserts=dataColumns(prepared);
      const row=await statement(`INSERT INTO ${table} (${inserts.map(([k])=>quote(k)).join(',')}) VALUES (${inserts.map(()=>'?').join(',')}) ${suffix} RETURNING *`,[...inserts.map(([,v])=>v),...columns.map(([,v])=>v)]).first<any>();
      return row?hydrate(row):(await api.findUnique(args))!;
    },
    async deleteMany(args:any={}) {const params:unknown[]=[];const filter=whereSql(args.where,params);const r=await statement(`DELETE FROM ${table}${filter}`,params).run();return {count:r.meta.changes};},
    async delete(args:any):Promise<T> {const row=await api.findUnique(args);if(!row)throw new Error('Record not found');await api.deleteMany(args);return row;},
    async updateMany(args:any) {const columns=dataColumns({...args.data,...((meta.cols as readonly string[]).includes('updatedAt')?{updatedAt:new Date()}: {})});const params=columns.map(([,v])=>v);const filter=whereSql(args.where,params);const r=await statement(`UPDATE ${table} SET ${columns.map(([k])=>quote(k)+' = ?').join(',')}${filter}`,params).run();return {count:r.meta.changes};},
    async count(args:any={}) {const params:unknown[]=[];return Number((await query<any>(`SELECT COUNT(*) AS n FROM ${table}`+whereSql(args.where,params),params))[0].n);},
    async aggregate(args:any):Promise<{_sum:Record<string,number|null>}> {const keys=Object.keys(args._sum);const row=(await query<any>(`SELECT ${keys.map(k=>`SUM(${quote(k)}) AS ${quote(k)}`).join(',')} FROM ${table}`))[0];return {_sum:row};},
  };
  return api;
}
export const db={
  customer:delegate<Customer>('customer'), eventInfo:delegate<EventInfo>('eventInfo'),giftTier:delegate<GiftTier>('giftTier'),
  drawPrize:delegate<DrawPrize>('drawPrize'),luckyDrawEvent:delegate<LuckyDrawEvent>('luckyDrawEvent'),remoteCommand:delegate<RemoteCommand>('remoteCommand'),
  appConfig:delegate<AppConfig>('appConfig'),eventSnapshot:delegate<EventSnapshot>('eventSnapshot'),eventSnapshotCustomer:delegate<EventSnapshotCustomer>('eventSnapshotCustomer'),
  async $queryRaw<T=unknown[]>(strings:TemplateStringsArray,...values:unknown[]):Promise<T>{return await query(strings.join('?'),values) as T;},
  async $executeRaw(strings:TemplateStringsArray,...values:unknown[]){return (await statement(strings.join('?'),values).run()).meta.changes;},
  async $executeRawUnsafe(sql:string){return (await statement(sql).run()).meta.changes;},
};
