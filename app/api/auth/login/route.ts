import { NextRequest,NextResponse } from 'next/server';
import { ensurePassword,verifyPassword,createToken,COOKIE,cookieOptions } from '@/lib/own-auth';
import { statement } from '@/lib/sites-db';
export async function POST(request:NextRequest){try{const body=await request.json<any>();const password=body?.password;if(typeof password!=='string'||!password||password.length>128)return NextResponse.json({success:false,error:'Vui lòng nhập mật khẩu'},{status:400});
 const config=await ensurePassword();if(config.lockedUntil&&new Date(config.lockedUntil).getTime()>Date.now())return NextResponse.json({success:false,error:'Tạm khóa 15 phút do nhập sai nhiều lần.'},{status:429});
 if(!await verifyPassword(password,config.passwordHash)){await statement(`UPDATE AppConfig SET failedLoginAttempts=CASE WHEN failedLoginAttempts>=4 THEN 0 ELSE failedLoginAttempts+1 END,lockedUntil=CASE WHEN failedLoginAttempts>=4 THEN ? ELSE lockedUntil END WHERE id='default'`,[new Date(Date.now()+900000)]).run();return NextResponse.json({success:false,error:'Mật khẩu không đúng'},{status:401});}
 await statement("UPDATE AppConfig SET failedLoginAttempts=0,lockedUntil=NULL WHERE id='default'").run();const response=NextResponse.json({success:true});response.cookies.set(COOKIE,await createToken(config.passwordHash),cookieOptions);response.headers.set('Cache-Control','no-store');return response;
 }catch(error){console.error('Application login failed',error instanceof Error?error.message:'unknown');return NextResponse.json({success:false,error:'Chưa đăng nhập được. Vui lòng thử lại.'},{status:503});}}
