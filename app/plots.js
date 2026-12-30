// Canvas coordinates are CSS pixels. Both plots share one distance cursor.
const Plots = (() => {
  const ink='#153d34', paper='#fffef7', red='#d74017', muted='#536961';
  const clamp = (v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function prepare(canvas) {
    const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio||1,2);
    if (canvas.width!==Math.round(w*r) || canvas.height!==Math.round(h*r)) {
      canvas.width=Math.round(w*r);
      canvas.height=Math.round(h*r);
    }
    const c=canvas.getContext('2d');
    c.setTransform(r,0,0,r,0,0);
    c.clearRect(0,0,w,h);
    c.lineCap=c.lineJoin='round';
    c.textBaseline='middle';
    return {c,w,h};
  }
  function stroke(c,color,width) {
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function path(c,points) {
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  }
  function dot(c,x,y,r,fill,border,width=2) {
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI);
    c.fillStyle=fill; c.fill();
    if (border) stroke(c,border,width);
  }
  function text(c,s,x,y,align='center',color=ink,font='12px Arial',outline=false) {
    c.font=font; c.fillStyle=color; c.textAlign=align;
    if (outline) {
      c.strokeStyle=paper; c.lineWidth=3;
      c.strokeText(s,x,y);
    }
    c.fillText(s,x,y);
  }
  function nice(n) {
    const p=10**Math.floor(Math.log10(n));
    return p*(n>=5*p?5:n>=2*p?2:1);
  }
  // Smallest round axis step that is at least n.
  const step = n => {
    const p=10**Math.floor(Math.log10(n));
    return p*[1,2,2.5,5,10].find(m=>m*p>=n*(1-1e-9));
  };
  const whole = n => n.toLocaleString('en-US',{maximumFractionDigits:2});

  function frame(lines) {
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for (const line of lines) for (const p of line) {
      x0=Math.min(x0,p.x); x1=Math.max(x1,p.x);
      y0=Math.min(y0,p.y); y1=Math.max(y1,p.y);
    }
    return {x:(x0+x1)/2,y:(y0+y1)/2,width:x1-x0,height:y1-y0};
  }

  function drawMap(canvas,s) {
    const {c,w,h}=prepare(canvas);
    const {route,analysis:a,box,view,image,point,imperial}=s;
    const fit=Math.min((w-124)/Math.max(box.width,1e-15),(h-122)/Math.max(box.height,1e-15));
    const scale=fit*view.zoom;
    const screen = p=>[w/2-9+(p.x-view.x)*scale,h/2+(p.y-view.y)*scale];
    c.fillStyle='#e9ebe1'; c.fillRect(0,0,w,h);
    if (route.bounds && image?.naturalWidth) {
      const [x,y,dx,dy]=route.bounds;
      c.drawImage(image,...screen({x,y}),dx*scale,dy*scale);
    } else {
      // Imported files do not have off-route terrain. Use a neutral coordinate grid.
      const spacing=nice(140/scale)*scale;
      c.beginPath();
      for(let x=(w/2-view.x*scale)%spacing;x<w;x+=spacing){c.moveTo(x,0);c.lineTo(x,h)}
      for(let y=(h/2-view.y*scale)%spacing;y<h;y+=spacing){c.moveTo(0,y);c.lineTo(w,y)}
      stroke(c,'#d2dacd',1);
    }

    const lines=a.lines.map(l=>l.map(screen));
    for (const l of lines) {
      path(c,l); stroke(c,paper,6.4); stroke(c,red,3.4);
    }
    if(s.highlight) {
      const {start,span,line}=a.steep;
      const part=[Trail.interpolate(line,start),...line.filter(p=>p.d>start && p.d<start+span),Trail.interpolate(line,start+span)];
      path(c,part.map(screen)); stroke(c,paper,9); stroke(c,ink,5);
    }

    // Place names outside the path, reserving space for controls and attribution.
    const used=[[0,0,55,85],[w-66,0,w,158],[0,h-64,110,h],[w-305,h-24,w,h]];
    function label([x,y],name,primary) {
      if (x<0 || x>w || y<0 || y>h) return;
      const font=primary?'bold 13px Arial':'italic 14px Georgia';
      c.font=font;
      const width=c.measureText(name).width+16;
      const dx=13+width/2;
      const options=[[0,-26],[0,26],[dx,0],[-dx,0],[dx,-20],[-dx,20],[dx,20],[-dx,-20],[0,42],[0,-42],[-dx,36],[dx,36],[-dx,-42],[dx,-42],[0,62]];
      for(const [ox,oy] of options) {
        const l=x+ox-width/2,t=y+oy-12,r=l+width,b=t+24;
        if(l<4 || r>w-4 || t<5 || b>h-5) continue;
        if(used.some(([x0,y0,x1,y1])=>x1>l-3 && x0<r+3 && y1>t-3 && y0<b+3)) continue;
        if(lines.some(line=>line.some(([px,py])=>px>l-2 && px<r+2 && py>t-2 && py<b+2))) continue;
        used.push([l,t,r,b]);
        if(primary) {
          c.fillStyle=ink; c.beginPath(); c.roundRect(l,t,width,24,5); c.fill();
        } else dot(c,x,y,3,ink,paper,1.5);
        text(c,name,x+ox,y+oy+.5,'center',primary?paper:ink,font,!primary);
        break;
      }
    }
    const start=lines[0][0],end=lines.at(-1).at(-1);
    dot(c,...start,7,paper,ink,3);
    dot(c,...end,7,ink,paper,2.5);
    const loop=Math.hypot(start[0]-end[0],start[1]-end[1])<18;
    label(start,loop?'Start & finish':route.ends[0],true);
    if(!loop) label(end,route.ends[1],true);
    for(const [name,lon,lat] of route.places) {
      const [x,y]=Trail.mercator([lon,lat]);
      label(screen({x,y}),name,false);
    }
    if(point) {
      const [x,y]=screen(point);
      dot(c,x,y,8,paper,ink,2.5); dot(c,x,y,4,red);
    }
    text(c,'N',31,24,'center',ink,'bold 12px Arial',true);
    path(c,[[31,35],[39,58],[31,53],[23,58],[31,35]]);
    c.fillStyle=ink; c.fill(); stroke(c,paper,1.6);
    path(c,[[31,39],[36,55],[31,52]]); c.fillStyle=paper; c.fill();
    const meters=2*Math.PI*6371008.8/Math.cosh(Math.PI*(1-2*view.y))/scale;
    const large=imperial?1609.344:1000, small=imperial?.3048:1;
    const unit=90*meters<large*(imperial?.5:1)?small:large;
    const amount=nice(90*meters/unit),len=amount*unit/meters;
    const scaleLabel=whole(amount)+(unit===small?(imperial?' ft':' m'):(imperial?' mi':' km'));
    const base=h-(w<470?34:15);
    text(c,scaleLabel,18,base-15,'left',ink,'bold 11px Arial',true);
    path(c,[[18,base-5],[18,base],[18+len,base],[18+len,base-5]]);
    stroke(c,paper,4); stroke(c,ink,2);
    return {scale,screen,lines};
  }

  function drawChart(canvas,s) {
    const {c,w,h}=prepare(canvas),{analysis:a,point,imperial}=s;
    const km=imperial?1609.344:1000, vertical=imperial?1/.3048:1;
    const left=a.complete?(imperial?57:50):7, right=w-8, top=16, bottom=h-27;
    const X=d=>left+d/a.d*(right-left);
    const dist=x=>clamp((x-left)/(right-left),0,1)*a.d;
    const range=Math.max(2,a.high-a.low), mid=(a.high+a.low)/2;
    const Y=z=>a.complete ? top+((mid-z)/range+.5)*(bottom-top) : (top+bottom)/2;
    if(a.complete) {
      const lo=(mid-range/2)*vertical, hi=(mid+range/2)*vertical, rise=step((hi-lo)/3.5);
      for(let v=Math.ceil(lo/rise)*rise;v<=hi+1e-9;v+=rise) {
        const y=Y(v/vertical);
        text(c,whole(v)+(imperial?' ft':' m'),left-9,y,'right',muted,'11px Arial');
        path(c,[[left,y],[right,y]]); stroke(c,'#d6dcd1',1);
      }
    }
    const short=a.d<km, per=short?(imperial?.3048:1):km, total=a.d/per;
    const gap=step(total/(w>600?6:3));
    for(let v=0;v<=total+1e-9;v+=gap){
      const x=X(v*per);
      text(c,whole(v)+' '+(short?(imperial?'ft':'m'):(imperial?'mi':'km')),x,bottom+16,
        v===0?'left':x>right-22?'right':'center',muted,'11px Arial');
    }
    if(a.steep && Math.abs(a.steep.grade)>1e-6) {
      const {start,span}=a.steep;
      c.fillStyle='#f2dfcf'; c.fillRect(X(start),top-5,Math.max(2,X(start+span)-X(start)),bottom-top+5);
    }
    for(const line of a.lines) {
      const coords=line.map(p=>[X(p.d),Y(p.z)]);
      if(a.complete) {
        path(c,[...coords,[coords.at(-1)[0],bottom],[coords[0][0],bottom]]);
        c.fillStyle='#a5bca880'; c.fill();
      }
      path(c,coords); stroke(c,ink,2.3);
      if(a.steep?.line===line && Math.abs(a.steep.grade)>1e-6) {
        const {start,span}=a.steep;
        c.save(); c.beginPath(); c.rect(X(start),0,X(start+span)-X(start),h); c.clip();
        path(c,coords); stroke(c,red,3.5); c.restore();
      }
    }
    if(point) {
      const x=X(point.d),y=Y(point.z);
      path(c,[[x,top-6],[x,bottom]]); stroke(c,ink,1.2);
      dot(c,x,y,5.5,red,paper,2);
    }
    return dist;
  }
  return {frame,drawMap,drawChart,clamp};
})();
