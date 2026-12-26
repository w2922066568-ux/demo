// Pre-encoded original mechanical recordings, never synthesize audio in the runtime.
const groups={tooth:'tooth',lock:'lock',mark:'mark',down:'down',up:'up',brake:'brake',slide:'slide',magnet:'magnet',slam:'slam',on:'on',off:'off',wind:'wind',creak:'creak',taut:'taut',spring:'spring',popIn:'popIn',popOut:'popOut'};
export function createFoley(settings){
  const pools=new Map();let last=-1000;let muted=false;
  const make=(src)=>{const a=dy.createInnerAudioContext();a.src=src;a.loop=false;a.autoplay=false;return a};
  function prepare(item){const kinds=[['tooth','lock','mark','down','up','brake'],['magnet','slam','slide'],['on','off'],['spring','wind','creak','taut'],['popIn','popOut']][item];if(!dy.createInnerAudioContext)return;
    for(const kind of kinds){const key=kind+'-'+settings.tone;if(pools.has(key))continue;try{const src='sounds/'+key+'.mp3';pools.set(key,{players:[make(src),make(src)],i:0})}catch(e){console.warn('sound unavailable',String(e))}}
  }
  function hear(e){if(muted||settings.muted||settings.volume<=0)return;const now=performance.now(); if(now-last<34&&e.kind==='tooth')return;last=now;const key=groups[e.kind]+'-'+settings.tone;const pool=pools.get(key);if(!pool)return;
    try{const a=pool.players[pool.i++%pool.players.length];a.stop();a.volume=Math.min(1,settings.volume/100*(e.amp||1));a.seek(0);a.play()}catch(e){console.warn('sound play',String(e))}
  }
  function silence(b){muted=b;if(b) for(const pool of pools.values())for(const a of pool.players)try{a.stop()}catch(e){}}
  return {prepare,hear,silence};
}
