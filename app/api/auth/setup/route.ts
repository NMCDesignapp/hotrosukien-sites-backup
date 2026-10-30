import { NextResponse } from 'next/server';
export async function POST(){ return NextResponse.json({success:false,error:'Ứng dụng sử dụng đăng nhập ChatGPT. Quản lý quyền truy cập trong phần Chia sẻ.'},{status:400}); }
