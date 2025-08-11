import { NextResponse } from 'next/server';
import { geocodeCity } from '../../../lib/providers';

export async function GET(req){
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  if(!q) return NextResponse.json({ error: 'missing q' }, { status: 400 });
  const gc = await geocodeCity(q);
  if(!gc) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(gc);
}
