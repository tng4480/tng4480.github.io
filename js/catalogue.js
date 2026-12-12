import { $ } from './kit.js';
import { PAL } from './look.js';

// Small line illustrations keep the index instant, even before the later
// WebGL sets have loaded. Each drawing shares the same 64 × 48 viewBox.
const entries = {
  hello: [PAL.coral, 'The collection', 'M5 39V23h15v16m4 0V9h16v30m4 0V17h15v22M2 39h60'],
  wheel: [PAL.marigold, 'Sim racing', 'M13 7H51Q60 7 59 23L57 34Q56 40 48 40H16Q8 40 7 34L5 23Q4 7 13 7ZM15 14v17m34-17v17M25 12h14M25 35h14M32 18a6 6 0 1 0 .01 0'],
  qbikes: [PAL.marigold, 'Bike sharing', 'M14 19a11 11 0 1 0 .1 0M50 19a11 11 0 1 0 .1 0M14 30l11-15h18L32 30H14m18 0L22 9m-5 0h10m23 21L40 7h8'],
  wing: ['#ffcf80', 'Autonomous flight', 'M30 4Q32 0 34 4L36 17 60 27V32L36 27 35 37 43 42V45L32 43 21 45V42L29 37 28 27 4 32V27L28 17ZM12 24v6m40-6v6'],
  quad: [PAL.lime, 'Camera tracking', 'M14 3a8 8 0 1 0 .01 0M50 3a8 8 0 1 0 .01 0M14 29a8 8 0 1 0 .01 0M50 29a8 8 0 1 0 .01 0M14 11l36 26m0-26L14 37M26 17h12v14H26Z'],
  melete: [PAL.teal, 'Remote meter readings', 'M10 13h44v29H10zM17 21h30v10H17zM24 22v8m8-8v8m8-8v8M20 13V5h5m19 8V5h-5'],
  anima: [PAL.sky, 'Clinical AI', 'M24 12a8 8 0 0 1 16 0v10a8 8 0 0 1-16 0zM17 19v4a15 15 0 0 0 30 0v-4M32 38v6m-8 0h16M24 13h6m-6 6h6'],
  ergoflow: [PAL.sky, 'Model routing', 'M27 3h10v9H27zM32 12v20M11 32V21H53V32M5 32h12v12H5zM26 32h12v12H26zM47 32h12v12H47z'],
  tldr: [PAL.violet, 'Reading extension', 'M16 4h25l8 8v32H16zM40 4v10h9M22 19h19m-19 6h12m-12 6h20m-20 6h9'],
  hb: [PAL.violet, 'Local AI', 'M10 8h44v26H10zM10 34l-6 6h56l-6-6M26 17l-5 4 5 4m12-8 5 4-5 4m-4-11-4 14'],
  robotics: [PAL.pink, 'Cambridge University', 'M14 14H50V39H14ZM32 14V5m-3 0h6M8 21v10m48-10v10M23 22v3m18-3v3M26 32h12'],
  show: [PAL.coral, 'Experiments and awards', 'M12 39V25a20 20 0 0 1 40 0v14M6 39h52v5H6zM32 14l3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'],
  contact: ['#292726', 'Get in touch', 'M7 8H57V40H7ZM7 9l25 20L57 9M7 39l17-17m33 17L40 22']
};

export function buildCatalogue(scenes,jump) {
  const dialog=$('index'), nav=$('chapters');
  function preview(i) {
    const {id,name}=scenes[i];
    const [color,subtitle,drawing]=entries[id];
    dialog.style.setProperty('--cover',color);
    $('cover').classList.toggle('night',id==='contact');
    $('coverTitle').textContent=name;
    $('coverSubtitle').textContent=subtitle;
    $('drawing').setAttribute('d',drawing);
    $('coverNo').textContent=String(i).padStart(2,'0');
  }
  $('closeIndex').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  scenes.forEach(({name,id},i)=>{
    const button=document.createElement('button');
    button.style.setProperty('--swatch',entries[id][0]);
    button.innerHTML='<span>'+String(i).padStart(2,'0')+'</span><i></i>'+name+'<span aria-hidden="true">↗</span>';
    const icon=$('drawing').parentNode.cloneNode(true);
    icon.setAttribute('aria-hidden','true');
    icon.firstElementChild.removeAttribute('id');
    icon.firstElementChild.setAttribute('d',entries[id][2]);
    button.querySelector('i').append(icon);
    button.onpointerenter=button.onfocus=()=>preview(i);
    button.onclick=()=>{dialog.close();jump(id)};
    nav.append(button);
  });
  $('indexBtn').onclick=()=>{
    const current=Math.max(0,scenes.findIndex(s=>s.id===document.documentElement.dataset.scene));
    [...nav.children].forEach((b,i)=>b.setAttribute('aria-current',i===current));
    preview(current);
    dialog.showModal();
    nav.children[current].scrollIntoView({block:'nearest'});
  };
}
