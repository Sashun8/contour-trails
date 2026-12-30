// Exercise the real app and collect its canvas paths for Pillow, without a browser.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=__dirname+'/../app/';
const html=fs.readFileSync(app+'index.html','utf8');
const scripts=['data/routes','trail','plots','app'].map(f=>fs.readFileSync(app+f+'.js','utf8')).join('\n');
function canvasLog() {
  let path=[],clip,rect;
  return {
    commands:[],
    clearRect(){this.commands=[]},
    setTransform(){},beginPath(){path=[]},
    moveTo(x,y){path.push([x,y,true])},lineTo(x,y){path.push([x,y])},
    arc(x,y,r){path=['circle',x,y,r]},
    roundRect(...args){path=['round',...args]},
    rect(...args){rect=args},save(){},clip(){clip=rect},restore(){clip=null},
    stroke(){this.commands.push(['stroke',this.strokeStyle,this.lineWidth,path,clip])},
    fill(){this.commands.push(['fill',this.fillStyle,path])},
    fillRect(...args){this.commands.push(['rect',this.fillStyle,...args])},
    drawImage(img,...args){this.commands.push(['image',img.src,...args])},
    measureText(str){return {width:str.length*7}},
    fillText(...args){this.commands.push(['text',this.font,this.fillStyle,this.textAlign,...args])},
    strokeText(...args){this.commands.push(['outline',this.font,this.strokeStyle,this.textAlign,...args])}
  };
}
function run(width,height,chartWidth,chartHeight) {
  const ids=Array.from(html.matchAll(/id="([^"]+)"/g),m=>m[1]);
  const dom=Object.fromEntries(ids.map(id=>[id,{
    textContent:'',style:{},setAttribute(k,v){this[k]=v},querySelector(){return {}},
    append(...args){this.textContent=args.map(a=>a.textContent||a).join('')},
    add(){},scrollIntoView(){},getBoundingClientRect(){return {left:0,top:0}}
  }]));
  const map=canvasLog(),chart=canvasLog();
  Object.assign(dom.terrain,{getContext:()=>map,clientWidth:width,clientHeight:height});
  Object.assign(dom.chart,{getContext:()=>chart,clientWidth:chartWidth,clientHeight:chartHeight});
  let frame;
  const context=vm.createContext({
    document:{getElementById:id=>dom[id],createElement:()=>({}),querySelectorAll:()=>[]},
    window:{},location:{protocol:'file:'},devicePixelRatio:1,matchMedia:()=>({matches:false}),
    Image:class {naturalWidth=2280},Option:class {},ResizeObserver:class {observe(){}},
    requestAnimationFrame:f=>{frame=f;return 1}
  });
  vm.runInContext(scripts,context);
  function capture() {
    frame();
    const strings=Object.fromEntries(ids.map(id=>[id,dom[id].textContent]));
    const snap={map:map.commands,chart:chart.commands,strings};
    assert.doesNotMatch(JSON.stringify(snap),/NaN|Infinity|undefined/);
    return snap;
  }
  const snaps=[];
  for(const id of ['dome','kaibab','incline','barr']) {
    dom.routes.value=id;dom.routes.onchange();
    const initial=capture();snaps.push(initial);
    assert.equal(initial.map.filter(c=>c[0]==='image').length,1);
    assert.match(initial.strings.distance,/km$/);
    dom.steep.onclick(); assert.match(capture().strings.hint,/Steepest section/);
    dom.fit.onclick();capture();
    dom.chart.onpointerdown({clientX:chartWidth/2});assert.match(capture().strings.reading,/km · /);
    dom.units.onclick();assert.match(capture().strings.distance,/mi$/);
    dom.units.onclick();
  }
  vm.runInContext("selectRoute({name:'Local',id:'file',ends:['Start','Finish'],places:[],segments:[[[0,0,null],[0.01,0,null]]]})",context);
  const flat=capture();
  assert.equal(flat.strings.grade,'—');assert.equal(flat.strings.timeLabel,'Pace only');
  assert.ok(!flat.map.some(c=>c[0]==='image'));
  return snaps;
}
module.exports=run;
if(require.main===module) process.stdout.write(JSON.stringify({
  desktop:run(970,621,902,154),mobile:run(390,338,350,135)
}));
