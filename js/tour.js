// The tour uses the same camera moves, hashes and responsive stops as manual
// navigation. These are reading times at rest, in seconds at normal speed.
const holds = {
  hello: 1.6, wheel: 3.6, wheelInside: 2.8, qbikes: 3.8, unlocked: 2, lockInside: 2.6, wing: 3, wingPath: 2.8,
  wingAir: 2.6, quad: 3.6, airborne: 1.2, follow: 2.7, handover: 3, melete: 4,
  animaIn: 4.5, anima: 3, agent: 3, ergoflow: 4, debug: 2, explain: 2, stamp: 2.3, tldr: 4,
  rsvp: 1.2, hb: 4, robotics: 3.4, lap: 2, show: 4.5, prizes: 3
};

export function createTour({ toggle, speed, start, wake, home, atEnd, advance }) {
  let state='manual', elapsed=0, stop;
  const rates=[1,1.5,2,.75];
  let rate=0;
  function setState(next) {
    state=next;
    if (state==='manual') elapsed=0;
    const playing=state==='playing';
    const label=playing?'Pause tour':state==='paused'?'Resume tour':atEnd()?'Replay tour':'Play tour';
    toggle.setAttribute('aria-label',label);
    toggle.title=label;
    toggle.querySelector('span').textContent=label.split(' ')[0];
    toggle.classList.toggle('playing',playing);
    speed.hidden=state==='manual';
    start.firstChild.textContent=(playing?'Pause tour':state==='paused'?'Resume tour':'Play tour')+' ';
    start.lastElementChild.textContent=playing?'Ⅱ':'▶';
    wake();
  }
  function togglePlay() {
    if (state==='playing') return setState('paused');
    if (atEnd()) home();
    setState('playing');
  }
  start.onclick=()=>{togglePlay();toggle.focus({preventScroll:true})};
  toggle.onclick=togglePlay;
  speed.onclick=()=>{
    rate=(rate+1)%rates.length;
    speed.textContent=rates[rate]+'×';
    speed.setAttribute('aria-label','Tour speed '+speed.textContent);
  };
  function manual() {
    if (state!=='manual') setState('manual');
  }
  document.addEventListener('click',e=>{
    if (!e.target.closest('#tour,#speed,#sound,#start')) manual();
  },true);
  document.addEventListener('keydown',e=>{
    if (state==='manual' || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key==='Escape') manual();
    if (e.key===' ' && !e.target.closest('button,a,input,textarea,select')) {
      e.preventDefault();
      if (!e.repeat) togglePlay();
    }
  },true);
  setState('manual');
  return {
    manual,
    get playing(){return state==='playing'},
    get paused(){return state==='paused'},
    get rate(){return state==='playing'?rates[rate]:1},
    update(dt,id,busy) {
      if (id!==stop) {
        stop=id; elapsed=0;
        if (state==='manual') setState('manual');
      }
      if (state!=='playing' || busy) return;
      if (atEnd()) return setState('manual');
      elapsed+=dt;
      if (elapsed >= (holds[id]??3)) { elapsed=0; advance(); }
    }
  };
}
