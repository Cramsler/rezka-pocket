import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
function worker(offline=false) {
  const events={},saved=new Map(),origin='https://pocket.test';
  const key=request=>typeof request==='string'?request:new URL(request.url).pathname;
  const cache={addAll:async()=>{},put:async(request,response)=>{saved.set(key(request),await response.text());}};
  vm.runInNewContext(source,{URL,self:{addEventListener:(name,fn)=>{events[name]=fn;},skipWaiting(){},clients:{claim(){}}},location:{origin},caches:{open:async()=>cache,match:async request=>saved.has(key(request))?new Response(saved.get(key(request))):undefined},fetch:async()=>{if(offline)throw new Error('offline');return new Response('app shell');}});
  return {events,saved};
}
test('service worker leaves account requests and external video untouched',()=>{
  const {events}=worker();
  for(const url of ['https://pocket.test/api/session','https://cdn.test/video.m3u8']){let handled=false;events.fetch({request:{url,method:'GET'},respondWith(){handled=true;}});assert.equal(handled,false);}
});
test('navigation caches the shell before returning the response',async()=>{
  const {events,saved}=worker();let response;
  events.fetch({request:{url:'https://pocket.test/',mode:'navigate',method:'GET'},respondWith(promise){response=promise;}});
  assert.equal(await (await response).text(),'app shell');assert.equal(saved.get('/'),'app shell');
});
test('offline navigation restores the cached application shell',async()=>{
  const {events,saved}=worker(true);saved.set('/','cached app');let response;
  events.fetch({request:{url:'https://pocket.test/',mode:'navigate',method:'GET'},respondWith(promise){response=promise;}});
  assert.equal(await (await response).text(),'cached app');
});
