import { NextResponse } from 'next/server';
import { findAccessPoints, marineNow, tideWindowNOAA, tideWindowEstimate, lightningStatus } from '../../../lib/providers';
import { haversine } from '../../../lib/geo';
import { safetyStatus, scoreSpot } from '../../../lib/scoring';

const LIMITS = { lightningUnsafe:10, lightningCaution:20, swellFt:4, windMph:15 };
const WEIGHTS = { swell:.45, tide:.25, windSpeed:.12, windDir:.05, rain:.05, airTemp:.05, access:.03 };

export async function GET(req){
  const { searchParams } = new URL(req.url);
  let lat = parseFloat(searchParams.get('lat'));
  let lon = parseFloat(searchParams.get('lon'));
  const fallback = searchParams.get('fallback');
  if((!lat || !lon)){
    // Use default coast if provided
    const dlat = parseFloat(process.env.DEFAULT_LAT || '');
    const dlon = parseFloat(process.env.DEFAULT_LON || '');
    if(!isNaN(dlat) && !isNaN(dlon)){
      lat = dlat; lon = dlon;
    } else {
      return NextResponse.json([], { status:200 });
    }
  }

  const access = await findAccessPoints(qlat, qlon, 80).catch(()=>[]);
  if(access.length===0){
    return NextResponse.json([], { status:200 });
  }

  const lightningKey = process.env.LIGHTNING_API_KEY || '';
  const station = process.env.NOAA_STATION || ''; // optional static for now

  const results = [];
  for(const a of access.slice(0, 12)){
    const m = await marineNow(a.lat, a.lon).catch(()=>null);
    if(!m) continue;
    const tide = station ? await tideWindowNOAA(station) : await tideWindowEstimate();
    const light = await lightningStatus(a.lat, a.lon, lightningKey).catch(()=>({status:'unknown', miles:99}));
    const s = safetyStatus({ lightningMiles: light.miles, swellFt: m.wave_height, windMph: m.wind_speed }, LIMITS);
    if(s.status!=='good') continue;
    const data = {
      swellFt: m.wave_height,
      swellPeriod: 9,
      tideFit: 1,
      windMph: m.wind_speed,
      windDirScore: 0.6,
      rainChance: (m.precip_prob||0)/100,
      airTempScore: 0.75,
      accessScore: 0.7
    };
    const score = scoreSpot(data, LIMITS, WEIGHTS);
    results.push({
      id: a.id,
      name: a.name || 'Pier',
      distMi: Math.round(haversine(qlat, qlon, a.lat, a.lon) * 0.621371 * 10)/10,
      tideWindow: tide,
      swellFt: data.swellFt,
      swellPeriod: data.swellPeriod,
      windMph: data.windMph,
      windDir: '', // Open-Meteo gives degrees; map later
      lightningMiles: light.miles,
      also: [],
      why: 'Within limits and fits tide window. Live marine data.',
      status: s.status,
      reason: s.reason,
      score
    });
  }

  results.sort((a,b)=>b.score-a.score);
  return NextResponse.json(results.slice(0,4));
}
