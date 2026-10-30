import { NextResponse } from 'next/server';
import { batch, statement } from '@/lib/sites-db';

export async function GET(){
  try{
    const results=await batch([
      statement('SELECT c.*,h.color AS mcHighlight FROM "Customer" c LEFT JOIN customer_highlight_state h ON h.customer_id=c.id ORDER BY c.createdAt ASC'),
      statement('SELECT * FROM recruitment_candidate ORDER BY created_at ASC'),
      statement('SELECT * FROM "GiftTier" ORDER BY "order" ASC'),statement('SELECT * FROM "DrawPrize" ORDER BY "order" ASC'),
      statement('SELECT * FROM "EventInfo" WHERE id=\'default\''),statement('SELECT mode FROM event_mode_config WHERE id=\'default\''),
      statement('SELECT * FROM recruitment_event_config WHERE id=\'default\''),
    ]);
    const mode=(results[5].results[0] as any)?.mode==='RECRUITMENT'?'RECRUITMENT':'CUSTOMER';
    const recruitment=results[6].results[0] as any;
    const customers=mode==='CUSTOMER'?results[0].results.map((c:any)=>({...c,mcRead:!!c.mcRead,mcHighlight:c.mcHighlight??(c.mcRead?'yellow':'')})):
      results[1].results.map((c:any)=>({id:c.id,name:c.name,advisor:c.manager,investmentFee:0,gift:'',giftValue:0,status:c.attending?'Chưa nhận quà':'Không nhận quà',note:c.note,mcRead:false,attending:!!c.attending,createdAt:c.created_at,updatedAt:c.updated_at}));
    return NextResponse.json({success:true,mode,customers,tiers:results[2].results,prizes:results[3].results,eventInfo:results[4].results[0]||{id:'default',name:'HỘI NGHỊ KHÁCH HÀNG',date:'',location:''},
      recruitmentSettings:recruitment?{name:recruitment.name,date:recruitment.date,location:recruitment.location,attendanceTitle:recruitment.attendance_title}:{name:'SỰ KIỆN TUYỂN DỤNG',date:'',location:'',attendanceTitle:'Tham dự BVLN'}},
      {headers:{'Cache-Control':'no-store, max-age=0'}});
  }catch(error){console.error('Remote state failed:',error);return NextResponse.json({success:false,error:'Chưa tải được dữ liệu Remote'},{status:500});}
}
