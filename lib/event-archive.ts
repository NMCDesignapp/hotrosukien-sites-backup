import { batch, statement } from './sites-db';

// Snapshot, customers, winners and the next draw generation commit together.
// INSERT ... SELECT reads the live lists inside the same D1 batch, so a result
// cannot slip between the archive read and clearing the current event.
export async function archiveEvent(name: string | undefined, clear: boolean) {
  const id=crypto.randomUUID();const generation=crypto.randomUUID();
  const suffix=clear?'':' - Tổng kết';
  const statements=[
    statement(`INSERT INTO "EventSnapshot" (id,name,date,location,totalCustomers,totalFee,totalGiftValue)
      SELECT ?,COALESCE(NULLIF(?,''),NULLIF((SELECT name FROM "EventInfo" WHERE id='default'),''),'Sự kiện') || ?,
      COALESCE((SELECT date FROM "EventInfo" WHERE id='default'),''),
      COALESCE((SELECT location FROM "EventInfo" WHERE id='default'),''),
      COUNT(*),COALESCE(SUM(investmentFee),0),COALESCE(SUM(giftValue),0) FROM "Customer"
      HAVING ?=1 OR (SELECT lifecycle FROM event_ops_runtime WHERE id='default')='LIVE'`,[id,name||'',suffix,clear?1:0]),
    statement(`INSERT INTO "EventSnapshotCustomer" (id,snapshotId,name,advisor,investmentFee,gift,gift2,giftValue,status,note)
      SELECT ? || '-' || id,?,name,advisor,investmentFee,gift,gift2,giftValue,status,note FROM "Customer"
      WHERE EXISTS(SELECT 1 FROM "EventSnapshot" WHERE id=?)`,[id,id,id]),
    statement(`INSERT INTO event_snapshot_winner (snapshot_id,winner_id,customer_name,advisor,prize_name,gift,draw_mode,created_at)
      SELECT ?,id,customer_name,advisor,prize_name,gift,draw_mode,created_at FROM lucky_draw_winner
      WHERE EXISTS(SELECT 1 FROM "EventSnapshot" WHERE id=?)`,[id,id]),
  ];
  if(clear){statements.push(
    statement('DELETE FROM "Customer"'),statement('DELETE FROM customer_highlight_state'),statement('DELETE FROM lucky_draw_winner'),
    statement("UPDATE event_ops_undo SET undone_at=NOW() WHERE undone_at IS NULL"),
    statement(`UPDATE event_ops_runtime SET draw_generation=?,lifecycle='IDLE',started_at=NULL,ended_at=NULL,start_snapshot_json='{}',last_summary_json='{}',updated_at=NOW() WHERE id='default'`,[generation]),
    statement('INSERT INTO "RemoteCommand" (id,command,payload) VALUES (?,\'REFRESH_WINNERS\',\'{}\')',[crypto.randomUUID()]),
    statement('INSERT INTO "RemoteCommand" (id,command,payload) VALUES (?,\'REFRESH_DATA\',\'{"scope":"customers"}\')',[crypto.randomUUID()]),
  );}else{statements.push(statement(`UPDATE event_ops_runtime SET lifecycle='ENDED',ended_at=NOW(),
    last_summary_json=(SELECT json_object('endedAt',NOW(),'snapshotId',id,'totalCustomers',totalCustomers,'totalFee',totalFee,'totalGiftValue',totalGiftValue,'totalWinners',(SELECT COUNT(*) FROM event_snapshot_winner WHERE snapshot_id=?)) FROM "EventSnapshot" WHERE id=?),updated_at=NOW()
    WHERE id='default' AND EXISTS(SELECT 1 FROM "EventSnapshot" WHERE id=?)`,[id,id,id]));}
  statements.push(statement('SELECT * FROM "EventSnapshot" WHERE id=?',[id]),statement('SELECT COUNT(*) AS n FROM event_snapshot_winner WHERE snapshot_id=?',[id]));
  const results=await batch(statements);const snapshot=results.at(-2)?.results[0] as any;
  if(!snapshot)throw new Error('Sự kiện đã được tổng kết.');
  const savedWinners=Number((results.at(-1)?.results[0] as any)?.n||0);
  return {snapshot,clearedCustomers:clear?snapshot.totalCustomers:0,savedWinners,
    summary:{endedAt:new Date().toISOString(),snapshotId:id,totalCustomers:snapshot.totalCustomers,totalFee:snapshot.totalFee,totalGiftValue:snapshot.totalGiftValue,totalWinners:savedWinners}};
}
