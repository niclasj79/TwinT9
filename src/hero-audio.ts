import type { Side } from './composer.ts'
import type { Session, Signal } from './session.ts'

let noise:AudioBuffer|undefined
/** Short mechanical transients, filtered sparks and resonant tails, panned toward the active hand. */
export function heroSound(ctx:AudioContext,event:Signal|Parameters<Session['onHero']>[0],side?:Side,step=0){
  const bus=ctx.createStereoPanner()
  bus.pan.value=side==='left'?-.57:side==='right'?.57:0
  bus.connect(ctx.destination)
  const start=ctx.currentTime
  const burst=(delay:number,from:number,to:number,length:number,volume:number,hiss=false)=>{
    const at=start+delay, gain=ctx.createGain(), end=at+length
    gain.gain.setValueAtTime(.0001,at)
    gain.gain.exponentialRampToValueAtTime(volume,at+.005)
    gain.gain.exponentialRampToValueAtTime(.0001,end)
    gain.connect(bus)
    const sweep=(f:AudioParam)=>{f.setValueAtTime(from,at);f.exponentialRampToValueAtTime(to,end)}
    if(hiss){
      if(!noise){
        noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.8),ctx.sampleRate)
        const data=noise.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      }
      const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter()
      filter.type='bandpass';filter.Q.value=1.5;sweep(filter.frequency)
      source.buffer=noise;source.connect(filter);filter.connect(gain);source.start(at);source.stop(end)
    }else{
      const tone=ctx.createOscillator()
      sweep(tone.frequency);tone.connect(gain);tone.start(at);tone.stop(end)
    }
  }
  switch(event){
    case 'suit':
      burst(0,68,295,.76,.095);burst(.015,350,4800,.67,.15,true)
      for(let i=0;i<4;i++)burst(.29+.085*i,1450,120,.095,.15,true)
      burst(.64,166,54,.36,.15);break
    case 'open':
      burst(0,155,720,.26,.055);burst(.035,690,7600,.44,.17,true)
      burst(.17,2120,1640,.29,.024);break
    case 'reverse':
      burst(0,2400,220,.24,.135,true);burst(.12,210,61,.15,.08);break
    case 'turn':
      burst(0,690+step*130,680+step*128,.115,.041)
      burst(0,1860+step*300,1730+step*300,.086,.013);break
    case 'cast':case 'dual':case 'finish':
      burst(0,2900,330,.35,.155,true);burst(.04,556,105,.27,.055)
      burst(.21,1440,1360,.37,.036)
      if(event!=='cast'){burst(.16,145,49,.55,.18);burst(.2,840,6400,.56,.14,true)}
      break
    default:
      burst(0,3100,380,.069,.11,true);burst(.008,event==='erase'?265:635,110,.095,.052)
  }
}
