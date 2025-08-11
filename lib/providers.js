const OM_BASE = 'https://marine-api.open-meteo.com/v1/marine';
const OM_PARAMS_NOW = 'hourly=wave_height,wind_speed,wind_direction,precipitation_probability&timezone=auto';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const NOAA_PRED = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';

export async function geocodeCity(q){
  const url = `${NOMINATIM}?q=${encodeURIComponent(q)}&format=json&limit=1`;
  const r = await fetch(url, { headers:{'User-Agent':'SharkTime/1.0'} });
  if(!r.ok) return null;
  const js = await r.json();
  if(!js || js.length===0) return null;
  return { lat: parseFloat(js[0].lat), lon: parseFloat(js[0].lon) };
}

export async function findAccessPoints(lat, lon, radiusKm=80){
  const bbox = 1; // degrees approx
  const query = `[out:json][timeout:25];
  (
    node["man_made"="pier"](around:${radiusKm*1000},${lat},${lon});
    way["man_made"="pier"](around:${radiusKm*1000},${lat},${lon});
    node["tourism"="pier"](around:${radiusKm*1000},${lat},${lon});
    way["tourism"="pier"](around:${radiusKm*1000},${lat},${lon});
  );
  out center 200;`;
  const r = await fetch(OVERPASS, { method:'POST', body: query, headers:{'Content-Type':'text/plain'} });
  if(!r.ok) return [];
  const js = await r.json();
  const items = (js.elements||[]).map(e=>{
    const c = e.center || { lat: e.lat, lon: e.lon };
    return { id: String(e.id), name: e.tags && (e.tags.name || 'Pier'), lat: c.lat, lon: c.lon };
  });
  // De-dupe by coords
  const seen = new Set();
  const unique = items.filter(i=>{
    const k = i.lat.toFixed(4)+','+i.lon.toFixed(4);
    if(seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return unique.slice(0, 20);
}

export async function marineNow(lat, lon){
  const url = `${OM_BASE}?latitude=${lat}&longitude=${lon}&${OM_PARAMS_NOW}`;
  const r = await fetch(url);
  if(!r.ok) return null;
  const js = await r.json();
  const idx = js.hourly.time.indexOf(js.current?.time || js.hourly.time[0]) || 0;
  return {
    wave_height: js.hourly.wave_height[idx],
    wind_speed: js.hourly.wind_speed[idx],
    wind_direction: js.hourly.wind_direction[idx],
    precip_prob: js.hourly.precipitation_probability[idx]
  };
}

export async function tideWindowEstimate(){
  // Placeholder when NOAA not configured: 3h from now to +4h
  const now = new Date();
  const start = new Date(now.getTime() + 60*60*1000);
  const end = new Date(now.getTime() + 4*60*60*1000);
  const f = x=> x.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' });
  return `${f(start)}–${f(end)}`;
}

export async function tideWindowNOAA(station){
  const now = new Date();
  const end = new Date(now.getTime() + 36*60*60*1000);
  const params = new URLSearchParams({
    product:'predictions',
    application:'SharkTime',
    begin_date: now.toISOString().slice(0,10).replace(/-/g,''),
    end_date: end.toISOString().slice(0,10).replace(/-/g,''),
    datum:'MLLW',
    interval:'hilo',
    station: station,
    time_zone:'lst_ldt',
    units:'english',
    format:'json'
  });
  const r = await fetch(`${NOAA_PRED}?${params.toString()}`);
  if(!r.ok) return tideWindowEstimate();
  const js = await r.json();
  const nowTs = now.getTime();
  // Find next High tide
  const nextHigh = (js.predictions||[]).find(p=> p.type==='H' && new Date(p.t).getTime() > nowTs);
  if(!nextHigh) return tideWindowEstimate();
  const high = new Date(nextHigh.t);
  const start = new Date(high.getTime() - 3*60*60*1000);
  const endWin = new Date(high.getTime() + 1*60*60*1000);
  const f = x=> x.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' });
  return `${f(start)}–${f(endWin)}`;
}

export async function lightningStatus(lat, lon, key){
  if(!key) return { status:'unknown', miles:99 };
  // Tomorrow.io realtime lightning proxy
  const url = `https://api.tomorrow.io/v4/weather/realtime?location=${lat},${lon}&fields=lightningStrikeDetection&apikey=${key}`;
  const r = await fetch(url);
  if(!r.ok) return { status:'unknown', miles:99 };
  const js = await r.json();
  const det = js?.data?.values?.lightningStrikeDetection; // boolean-ish or count
  // Simplified: if detection true, mark within 20 miles caution
  return det ? { status:'detected', miles:15 } : { status:'none', miles:99 };
}
