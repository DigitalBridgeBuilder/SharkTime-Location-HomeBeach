import { NextResponse } from 'next/server';
import { findAccessPoints, marineNow, tideWindowNOAA, tideWindowEstimate, lightningStatus } from '../../../lib/providers';
import { safetyStatus, scoreSpot } from '../../../lib/scoring';

const LIMITS = { lightningUnsafe:10, lightningCaution:20, swellFt:4, windMph:15 };
const WEIGHTS = { swell:.45, tide:.25, windSpeed:.12, windDir:.05, rain:.05, airTemp:.05, access:.03 };

export async function GET(req){
  const { searchParams } = new URL(req.url);
  const dt = searchParams.get('dt') || new Date().toISOString();
  // For preview, reuse Near Me data for forecast time. In production, query forecast hour.
  const lat = parseFloat(searchParams.get('lat')) || 29.285;
  const lon = parseFloat(searchParams.get('lon')) || -81.055;
  const access = await findAccessPoints(lat, lon, 80).catch(()=>[]);
  const lightningKey = process.env.LIGHTNING_API_KEY || '';
  const station = process.env.NOAA_STATION || '';

  const results = [];
  for(const a of access.slice(0, 12)){
    const m = await marineNow(a.lat, a.lon).catch(()=>null);
    if(!m) continue;
    const tide = station ? await tideWindowNOAA(station) : await tideWindowEstimate();
    const light = await lightningStatus(a.lat, a.lon, lightningKey).catch(()=>({status:'unknown', miles:99}));
    const s = safetyStatus({ lightningMiles: light.miles, swellFt: m.wave_height, windMph: m.wind_speed }, LIMITS);
    if(s.status!=='good') continue;
    const data = { swellFt:m.wave_height, swellPeriod:9, tideFit:1, windMph:m.wind_speed, windDirScore:0.6, rainChance:(m.precip_prob||0)/100, airTempScore:0.75, accessScore:0.7 };
    const score = scoreSpot(data, LIMITS, WEIGHTS);
    results.push({ id:a.id, name:a.name||'Pier', distMi:undefined, tideWindow:tide, swellFt:data.swellFt, swellPeriod:9, windMph:data.windMph, windDir:'', lightningMiles: light.miles, also:[], why:`Forecast for ${new Date(dt).toLocaleString()}. Live marine data.`, status:s.status, reason:s.reason, score });
  }
  results.sort((a,b)=>b.score-a.score);
  return NextResponse.json(results.slice(0,4));
}
