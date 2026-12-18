import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateLife, profiles } from '../../src/domain/life';
const now=Date.UTC(2026,11,18);
const p={component:'Motor',unit:'mm/s',limit:50,since:'2026-01-01T00:00:00Z',minHours:20,maxGapHours:2,horizonHours:40};
const rows=Array.from({length:30},(_,i)=>({unit:p.unit,rawValue:i+1,recordedAt:new Date(now-(29-i)*3600000).toISOString()}));
test('life uses elapsed time and explicit criteria only',()=>{
  assert.equal(estimateLife(rows,undefined,now).status,'unconfigured');
  assert.equal(estimateLife([...rows].reverse(),p,now).hours,20);
  assert.equal(estimateLife(rows,{...p,limit:30},now).status,'reached');
  assert.equal(estimateLife(rows,{...p,horizonHours:10},now).status,'horizon');
  assert.throws(()=>profiles('{"sensor":{}}'));
});
test('life withholds sparse, stale, noisy, flat and mixed data',()=>{
  for(const sample of [rows.slice(-10),rows.map(r=>({...r,rawValue:5})),rows.map((r,i)=>({...r,rawValue:i%2})),[...rows.slice(0,10),...rows.slice(15)]])
    assert.equal(estimateLife(sample,p,now).hours,undefined);
  assert.equal(estimateLife(rows,p,now+10800000).status,'stale');
  assert.equal(estimateLife(rows,{...p,unit:'C'},now).status,'invalid');
});
