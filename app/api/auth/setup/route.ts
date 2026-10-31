import { NextResponse } from 'next/server';
export async function POST(){return NextResponse.json({success:false,error:'Mật khẩu đã được thiết lập. Vui lòng đăng nhập.'},{status:403});}
