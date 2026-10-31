import { NextResponse } from 'next/server';
import {COOKIE,cookieOptions} from '@/lib/own-auth';
export async function POST(){const response=NextResponse.json({success:true});response.cookies.set(COOKIE,'',{...cookieOptions,maxAge:0});return response;}
