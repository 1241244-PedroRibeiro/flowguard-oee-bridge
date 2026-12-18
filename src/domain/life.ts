export interface Profile {
  component:string; unit:string; limit:number; since:string;
  minHours:number; maxGapHours:number; horizonHours:number;
}
export function profiles(raw?:string):Map<string,Profile>{
  const data=JSON.parse(raw || '{}');
  if(!data || typeof data!=='object' || Array.isArray(data)) throw Error('Invalid RUL_PROFILES_JSON');
  const result=new Map<string,Profile>();
  for(const [id,p] of Object.entries(data as Record<string,Profile>)){
    if(!p || !id || typeof p.component!=='string' || !p.component.trim() || typeof p.unit!=='string' || !p.unit.trim()
      || typeof p.since!=='string' || !p.since.endsWith('Z') || !Number.isFinite(Date.parse(p.since))
      || ![p.limit,p.minHours,p.maxGapHours,p.horizonHours].every(v=>Number.isFinite(v)&&v>0))
      throw Error('Invalid RUL sensor profile');
    result.set(id,p);
  }
  return result;
}
interface Reading { unit:string; rawValue:number; recordedAt:string }
const hour=3600000;
function fit(points:{x:number;y:number}[]){
  const mx=points.reduce((s,r)=>s+r.x,0)/points.length;
  const my=points.reduce((s,r)=>s+r.y,0)/points.length;
  let xx=0,xy=0,yy=0;
  for(const {x,y} of points){xx+=(x-mx)**2;xy+=(x-mx)*(y-my);yy+=(y-my)**2;}
  return {slope:xy/xx,r2:yy?xy*xy/(xx*yy):0};
}
export function estimateLife(rows:Reading[],p:Profile|undefined,now:number):{status:string;hours?:number;component?:string;unit?:string;limit?:number;count?:number;span?:number;rate?:number;r2?:number}{
  if(!p)return {status:'unconfigured'};
  const points=rows.map(r=>({x:Date.parse(r.recordedAt),y:r.rawValue,unit:r.unit})).sort((a,b)=>a.x-b.x);
  if(points.some(r=>!Number.isFinite(r.x)||r.x>now))return {status:'invalid'};
  const data=points.filter(r=>r.x>=Date.parse(p.since));
  const n=data.length,last=data[n-1];
  const info={component:p.component,limit:p.limit,unit:p.unit,count:n};
  if(!last)return {...info,status:'sparse'};
  if(data.some(r=>r.unit!==p.unit||!Number.isFinite(r.y)))return {...info,status:'invalid'};
  if(now-last.x>p.maxGapHours*hour)return {...info,status:'stale'};
  if(last.y>=p.limit)return {...info,status:'reached'};
  const span=(last.x-data[0].x)/hour;
  if(n<20||span<p.minHours||data.some((r,i)=>i>0&&(r.x===data[i-1].x||r.x-data[i-1].x>p.maxGapHours*hour)))
    return {...info,status:'sparse'};
  const {slope,r2}=fit(data);
  const recent=fit(data.slice(Math.floor(n/2)));
  if(!(slope>0 && r2>=0.8 && recent.r2>=0.6 && recent.slope/slope>=0.5 && recent.slope/slope<=1.5)
    ||data.some(r=>r.y>=p.limit))return {...info,status:'unstable'};
  const hours=((p.limit-last.y)/slope-(now-last.x))/hour;
  if(!(hours>0))return {...info,status:'stale'};
  if(hours>Math.min(span,p.horizonHours))return {...info,status:'horizon'};
  return {...info,status:'estimated',hours,span,rate:slope*hour,r2};
}

