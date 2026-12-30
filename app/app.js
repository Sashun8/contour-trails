'use strict';
const $=id=>document.getElementById(id);
const map=$('terrain'),chart=$('chart'),picker=$('routes');
const state={imperial:false};
let drawing, distanceAt, pending=0, generation=0, imported;
const put=(id,value)=>{$(id).textContent=value};
const number=n=>Math.round(n).toLocaleString('en-US');
const height=m=>state.imperial?number(m/.3048)+' ft':number(m)+' m';
function distance(m) {
  const factor=state.imperial?1609.344:1000;
  return m>0 && m<factor/10 ? height(m) : (m/factor).toFixed(2)+(state.imperial?' mi':' km');
}
function duration(hours) {
  const min=Math.round(hours*60);
  if(min<1) return '<1 min';
  return min<60 ? min+' min' : Math.floor(min/60)+' h'+(min%60?' '+min%60+' min':'');
}

function render() {
  pending=0;
  const {point,analysis:a,highlight}=state;
  drawing=Plots.drawMap(map,state);
  distanceAt=Plots.drawChart(chart,state);
  $('in').disabled=state.view.zoom>=12;
  $('out').disabled=state.view.zoom<=1;
  $('steep').setAttribute('aria-pressed',String(highlight));
  // At full view there is nothing to pan, so let a finger on the map scroll the page.
  map.style.touchAction=state.view.zoom>1?'none':'pan-y pinch-zoom';
  const reading=point ? distance(point.d)+(a.complete?' · '+height(point.z):'') :
    a.complete ? height(a.low)+' – '+height(a.high) : 'No elevation data';
  put('reading',reading);
  chart.setAttribute('aria-valuenow',String(Math.round(100*(point?.d||0)/a.d)));
  chart.setAttribute('aria-valuetext',point?reading:'Start of track');
  put('hint',highlight? 'Steepest section · '+distance(a.steep.start)+' – '+distance(a.steep.start+a.steep.span) :
    a.complete?'Trace the profile to locate a point on the map.':'Trace the distance line to follow your route.');
}
function schedule() { if(!pending) pending=requestAnimationFrame(render) }

function stats() {
  const {route:r,analysis:a,imperial}=state;
  put('units',imperial?'mi / ft':'km / m');
  $('units').setAttribute('aria-label',imperial?'Use kilometres and metres':'Use miles and feet');
  put('region',r.region);
  put('name',r.name);
  put('direction',r.ends.join('  →  '));
  put('distance',distance(a.d));
  put('scope',r.id==='file'?a.lines.length+' segment'+(a.lines.length===1?'':'s'):'One way');
  put('climb',a.complete?height(a.up):'—');
  put('descent',a.complete?height(a.down)+' descent':'No elevation');
  const grade=a.steep?.grade;
  put('grade',a.complete?(grade>0?'+':'')+grade.toFixed(1)+'%':'—');
  put('span',a.complete?'Over '+height(a.steep.span):'No elevation');
  $('steep').disabled=!a.complete || Math.abs(grade)<1e-6;
  $('steep').title=a.complete?'Locate steepest section by absolute grade':'';
  put('timeLabel',a.complete?'Walking time':'Pace only');
  put('time',duration(a.time));
  put('profileTitle',a.complete?'Elevation':'Distance');
  put('formulaTitle',a.complete?'Walking time · Naismith’s rule':'Time at a constant pace');
  const pace=imperial?'Distance (mi) ÷ 3.107':'Distance (km) ÷ 5';
  const ascent=imperial?'climb (ft) ÷ 1,969':'climb (m) ÷ 600';
  put('formula',pace+(a.complete?' + '+ascent:'')+'\u00a0=\u00a0hours');
  put('note',a.complete?r.note:'Missing elevations. Time excludes climb and the map shows the recorded line only.');
  const credit=$('credit');
  credit.textContent='';
  if(r.bounds) {
    const link=document.createElement('a');
    link.href='https://www.openstreetmap.org/copyright';
    link.target='_blank'; link.rel='noopener noreferrer';
    link.textContent='© OpenStreetMap contributors';
    credit.append(link,' · USGS 3DEP · '+r.interval+' m contours');
  } else credit.textContent='Local GPX · No basemap';
  schedule();
}

function fit() {
  state.view={x:state.box.x,y:state.box.y,zoom:1};
  state.point=null; state.highlight=false;
  schedule();
}
function selectRoute(route) {
  const analysis=Trail.analyze(route.segments||[route.points]);
  const image=route.bounds?new Image():null;
  Object.assign(state,{route,analysis,image,box:Plots.frame(analysis.lines)});
  if(image) {
    image.onload=schedule;
    image.onerror=()=>{if(state.image===image) message('Terrain image unavailable. Showing the route on a grid.')};
    image.src=route.image || 'data/'+route.id+'.jpg';
  }
  picker.value=route.id;
  $('message').hidden=true;
  fit(); stats();
}
for(const r of trails) picker.add(new Option(r.name+' · '+r.region.split(' · ').at(-1),r.id));
picker.onchange=()=>{
  generation++;
  selectRoute(picker.value==='file'?imported:trails.find(r=>r.id===picker.value));
};
$('units').onclick=()=>{state.imperial=!state.imperial;stats()};

function locate(d,highlight=false) {
  const {analysis:a,view}=state;
  const line=highlight?a.steep.line:a.lines.find(l=>d<=l.at(-1).d)||a.lines.at(-1);
  const point=Trail.interpolate(line,d);
  state.point=point; state.highlight=highlight;
  if(highlight) view.zoom=Plots.clamp(a.d/a.steep.span/4,1.5,8);
  if(view.zoom>1) {
    const [x,y]=drawing.screen(point);
    if(highlight || x<30 || y<30 || x>map.clientWidth-30 || y>map.clientHeight-30) {
      view.x=point.x; view.y=point.y;
    }
  }
  schedule();
}
$('steep').onclick=()=>{
  if(state.highlight) return fit();
  const {start,span}=state.analysis.steep;
  locate(start+span/2,true);
  if(matchMedia('(max-width:850px)').matches) $('map').scrollIntoView({block:'nearest'});
};
const inspect=e=>locate(distanceAt(e.clientX-chart.getBoundingClientRect().left));
chart.onpointerdown=inspect;
chart.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons) inspect(e)};
chart.onkeydown=e=>{
  const d=state.point?.d||0,total=state.analysis.d;
  const step=total/(e.shiftKey?10:100);
  const next={ArrowLeft:d-step,ArrowDown:d-step,ArrowRight:d+step,ArrowUp:d+step,Home:0,End:total}[e.key];
  if(next!==undefined) {e.preventDefault();locate(Plots.clamp(next,0,total))}
  if(e.key==='Escape') fit();
};

function zoom(factor) {
  const v=state.view;
  v.zoom=Plots.clamp(v.zoom*factor,1,12);
  if(v.zoom===1) return fit();
  if(state.point) {v.x=state.point.x;v.y=state.point.y}
  schedule();
}
$('in').onclick=()=>zoom(1.6);
$('out').onclick=()=>zoom(1/1.6);
$('fit').onclick=fit;
function pan(dx,dy) {
  const {view:v,box:b}=state;
  const x=b.width/2+map.clientWidth/drawing.scale*.25;
  const y=b.height/2+map.clientHeight/drawing.scale*.25;
  v.x=Plots.clamp(v.x+dx/drawing.scale,b.x-x,b.x+x);
  v.y=Plots.clamp(v.y+dy/drawing.scale,b.y-y,b.y+y);
  schedule();
}
map.onkeydown=e=>{
  const delta={ArrowLeft:[-45,0],ArrowRight:[45,0],ArrowUp:[0,-45],ArrowDown:[0,45]}[e.key];
  if(delta) pan(...delta);
  else if(e.key==='+'||e.key==='=') zoom(1.6);
  else if(e.key==='-') zoom(1/1.6);
  else if(e.key==='Home'||e.key==='Escape') fit();
  else return;
  e.preventDefault();
};
let drag;
map.onpointerdown=e=>{
  if(!e.isPrimary) return;
  map.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,moved:false};
};
map.onpointermove=e=>{
  if(!drag||!e.isPrimary) return;
  const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
  if(!drag.moved && Math.hypot(dx,dy)<4) return;
  drag={x:e.clientX,y:e.clientY,moved:true};
  pan(dx,dy);
};
map.onpointercancel=()=>{drag=null};
map.onpointerup=e=>{
  if(!drag || !e.isPrimary) return;
  const tap=!drag.moved; drag=null;
  if(!tap) return;
  const rect=map.getBoundingClientRect(), x=e.clientX-rect.left,y=e.clientY-rect.top;
  let best=28,d;
  drawing.lines.forEach((line,k)=>{
    const samples=state.analysis.lines[k];
    for(let i=1;i<line.length;i++){
      const [u,v]=line[i-1],dx=line[i][0]-u,dy=line[i][1]-v;
      const t=Plots.clamp(((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1),0,1);
      const error=Math.hypot(x-u-t*dx,y-v-t*dy);
      if(error<best) {
        best=error;
        d=samples[i-1].d+t*(samples[i].d-samples[i-1].d);
      }
    }
  });
  if(d!==undefined) locate(d);
  else { state.point=null; state.highlight=false; schedule() }
};

function message(msg) {
  $('message').querySelector('span').textContent=msg;
  $('message').hidden=false;
}
$('message').querySelector('button').onclick=()=>{$('message').hidden=true};
async function openFile(file) {
  if(!file) return;
  const seq=++generation;
  try {
    if(file.size>12*1024*1024) throw Error('Choose a GPX file under 12 MiB.');
    const xml=await file.text();
    if(seq!==generation) return;
    const route={name:file.name.replace(/\.gpx$/i,'')||'My route',region:'Local GPX',id:'file',
      ends:['Start','Finish'],places:[],segments:Trail.parseGPX(xml),
      note:'Uses recorded elevations without smoothing. GPS noise can inflate total climb.'};
    selectRoute(route);
    imported=route;
    if(!picker.querySelector('[value=file]')) picker.add(new Option('','file'));
    picker.querySelector('[value=file]').textContent='GPX · '+route.name;
    picker.value='file';
  } catch(err) {if(seq===generation) message(err.message)}
}
document.querySelectorAll('.pick').forEach(b=>b.onclick=()=>$('file').click());
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
window.ondragover=e=>{e.preventDefault();$('overlay').hidden=false};
window.ondragleave=e=>{if(!e.relatedTarget) $('overlay').hidden=true};
window.ondrop=e=>{
  e.preventDefault(); $('overlay').hidden=true;
  openFile(e.dataTransfer.files[0]);
};
selectRoute(trails[0]);
const observer=new ResizeObserver(schedule);
observer.observe(map); observer.observe(chart);
if(!trails[0].image && location.protocol==='https:' && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
