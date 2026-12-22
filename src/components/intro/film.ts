// The intro films (public/intro), rendered in Blender from BALANCE's own hookah
// model (scripts/intro-film). A film is ready-made video instead of a live 3D
// scene, so a phone shows it within the first moments of the page: no 3D
// engine to download, nothing to compile.
//
// The line at the bottom is the loading of the page: it runs from the first
// moment, evenly with the film, eases off while the page still needs time and
// is full exactly when the site opens. Its clock lives in the inline script too.
//
// What the guest sees, in order — there is never a bare background:
//   1. the hookah's outline drawing itself in light, inline in the HTML and
//      lined up with the film's first frame, plus drifting embers (pure CSS);
//   2. the film's first frame, a small picture;
//   3. the film, started by the inline script below before the site's own
//      JavaScript has arrived. It is one long take and plays once: the site
//      appears during its second half, when the page is ready.
// Where the browser refuses to play video by itself (iPhone Low Power Mode,
// some in-app browsers) an animated WebP of the same film plays instead.

import { OUTLINES } from "./outlines";
import { SEEN_KEY, type CaptionKey } from "./words";

export type FilmKind = "breath" | "rush";

/**
 * breath: the parts hang off balance, settle on one axis, the hookah takes one
 *   breath — coals flare, water bubbles, smoke rises — and the camera climbs
 *   into the smoke.
 * rush: the fast one — the camera dives through the closing parts to the coals.
 * Phones and tablets get breath, computers get rush (picked in FILM_BOOT).
 * Preview either anywhere with `?intro=breath` / `?intro=rush`.
 */
export const TOUCH_FILM: FilmKind = "breath";
export const DESKTOP_FILM: FilmKind = "rush";
/** Touch screens, plus windows as narrow as a phone. */
const TOUCH = "(pointer: coarse), (max-width: 767px)";

type Film = {
  /** Seconds of the film a guest always sees; the rest is there for slower pages. */
  core: number;
  exitMs: number;
  /** The first one is in the server's HTML, so it is the same for every film. */
  captions: [number, CaptionKey][];
};

export const FILMS: Record<FilmKind, Film> = {
  breath: { core: 6.8, exitMs: 1300, captions: [[0, "shaft"], [0.46, "coals"], [0.66, "smoke"]] },
  rush: { core: 2.9, exitMs: 900, captions: [[0, "shaft"], [0.35, "coals"], [0.7, "smoke"]] },
};

export const STAGE_ID = "intro-film";
export const LINE_ID = "intro-line";

/** Shared between the inline script (which keeps the clock) and SiteIntro. */
export type IntroClock = {
  /** 0..1, how far the line is; 1 = open the site. */
  p: number;
  /** The film the inline script picked. */
  kind?: FilmKind;
  /** Set by SiteIntro once the site's own code runs: before that the site can't open. */
  live?: boolean;
};

// Film late or missing: from here the line runs by itself (the outline is
// moving meanwhile). A film that arrives later still gets its full run.
const FILM_WAIT = 6;
// Page still not complete: open the site anyway, and never stay longer than LIMIT.
const PAGE_MAX = 12;
const LIMIT = 18;

const EMBERS = Array.from({ length: 12 }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const s = (1.5 + r(1) * 2.5).toFixed(1);
  return `<i style="left:${(6 + r(2) * 88).toFixed(0)}%;width:${s}px;height:${s}px;animation-duration:${(5 + r(3) * 6).toFixed(1)}s;animation-delay:-${(r(4) * 9).toFixed(1)}s"></i>`;
}).join("");

/**
 * Inline script, right after the empty stage element. Decides whether the
 * intro plays (once per visit), picks the shape for this screen, starts the
 * film and keeps the clock of the loading line. Kept as a global so the
 * component can run it if the page was rendered without it.
 */
export const FILM_BOOT = `(function(){
var F=${JSON.stringify({ core: { breath: FILMS.breath.core, rush: FILMS.rush.core }, touch: TOUCH_FILM, desktop: DESKTOP_FILM, out: OUTLINES, embers: EMBERS })};
window.__introFilm=function(){try{
var d=document,s=d.getElementById('${STAGE_ID}');if(!s||s.firstChild)return;
var q=new URLSearchParams(location.search).get('intro'),k=q||(matchMedia('${TOUCH}').matches?F.touch:F.desktop);if(!F.core[k])return;
var w=innerWidth>innerHeight*1.2?'wide':'tall',b='/intro/'+k+'-'+w,vb=w==='wide'?'0 0 1600 900':'0 0 720 1440';
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
s.dataset.shape=w;s.dataset.mode=calm?'still':'wait';
s.innerHTML='<img class="intro-film__shot" src="'+b+(calm?'-end':'')+'.webp" alt="" fetchpriority="high" decoding="async">'
+(calm?'':'<svg class="intro-film__line" viewBox="'+vb+'" preserveAspectRatio="xMidYMid slice">'+F.out[k+'-'+w].map(function(p,i){var a='pathLength="1" style="animation-delay:'+(i*.09)+'s" d="'+p+'"/>';return'<path class="halo" '+a+'<path '+a}).join('')+'</svg>'
+'<video class="intro-film__shot" muted autoplay playsinline webkit-playsinline preload="auto" disablepictureinpicture disableremoteplayback><source src="'+b+'.av1.mp4" type="video/mp4; codecs=&quot;av01.0.05M.10&quot;"><source src="'+b+'.mp4" type="video/mp4"></video>'
+'<div class="intro-film__embers">'+F.embers+'</div>');
var v=s.querySelector('video'),t0=performance.now(),last=t0;
var c=window.__introClock={p:0,kind:k},film=0,lead=0,begun=false,core=calm?.7:F.core[k];
if(v){var gone=false;v.muted=true;v.defaultMuted=true;
var lite=function(){if(gone||s.dataset.mode==='video')return;gone=true;var i=new Image();i.className='intro-film__shot is-on';i.alt='';
i.onload=function(){if(w==='wide'){s.dataset.shape='tall';s.querySelector('img').remove()}s.insertBefore(i,s.querySelector('.intro-film__embers'));v.remove();s.dataset.t0=performance.now();s.dataset.mode='lite'};i.src='/intro/'+k+'-lite.webp'};
v.addEventListener('playing',function(){s.dataset.mode='video';v.classList.add('is-on')},{once:true});
v.addEventListener('ended',function(){v.classList.add('is-over')});
v.querySelector('source:last-of-type').addEventListener('error',lite);v.addEventListener('error',lite);
var p=v.play();if(p)p.catch(function(e){if(e&&e.name==='NotAllowedError')lite()})}
requestAnimationFrame(function tick(n){
var dt=Math.min(100,n-last)/1000,el=(n-t0)/1000,m=s.dataset.mode;last=n;
if(!begun&&(m==='video'||m==='lite')){begun=true;film=0;lead=c.p}
if(m==='video')film=Math.max(film,v.currentTime);else if(m==='lite')film=(n-s.dataset.t0)/1000;else if(calm||el>${FILM_WAIT})film+=dt;
var ready=c.live&&(d.readyState==='complete'||el>${PAGE_MAX}),share=film/core,to;
if(ready&&share>=1||el>${LIMIT}&&c.live)to=1;
else if(share<=0)to=.1*(1-Math.exp(-el/2));
else to=lead+(.94-lead)*Math.min(share,1)+.05*(1-Math.exp(-Math.max(0,film-core)/3));
c.p+=Math.max(0,to-c.p)*(1-Math.pow(.9,dt*60));if(to===1&&c.p>.996)c.p=1;
var l=d.getElementById('${LINE_ID}');if(l)l.style.transform='scaleX('+c.p.toFixed(4)+')';
if(c.p<1&&s.isConnected)requestAnimationFrame(tick)});
}catch(e){}};
try{var h=document.documentElement;
if(location.search.indexOf('intro=')<0&&sessionStorage.getItem('${SEEN_KEY}')){h.classList.add('intro-seen')}
else{h.classList.add('intro-lock');window.__introFilm()}}catch(e){}
})()`;
