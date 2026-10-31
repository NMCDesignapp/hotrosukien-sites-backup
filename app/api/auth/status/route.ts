import { NextResponse } from 'next/server';
export async function GET(){return NextResponse.json({success:true,hasPassword:true,provider:'application'},{headers:{'Cache-Control':'no-store'}});}
