// Points are [longitude, latitude, elevation in metres]. Distances are horizontal.
const Trail = (() => {
  const radius = 6371008.8, rad = Math.PI / 180;
  function distance([x,y], [u,v]) {
    const h = Math.sin((v-y)*rad/2)**2 +
      Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((u-x)*rad/2)**2;
    return 2 * radius * Math.asin(Math.sqrt(Math.min(1,h)));
  }

  function hours(meters, climb) {
    return meters / 5000 + climb / 600;
  }

  function mercator([lon,lat]) {
    const phi = Math.max(-89.99999, Math.min(lat,89.99999))*rad;
    return [(lon+180)/360, (1-Math.asinh(Math.tan(phi))/Math.PI)/2];
  }

  function interpolate(line, d) {
    let lo = 0, hi = line.length-1;
    while (lo+1 < hi) {
      const mid = (lo+hi)>>1;
      if (line[mid].d <= d) lo = mid;
      else hi = mid;
    }
    const a = line[lo], b = line[hi];
    const t = Math.max(0,Math.min(1,(d-a.d)/(b.d-a.d)));
    return {d, x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t, z:a.z==null ? null : a.z+(b.z-a.z)*t};
  }

  function steepest(lines) {
    // A sliding window over a piecewise linear profile reaches an extreme
    // when either end meets a vertex. Never straddle a recording gap.
    const span = lines.reduce((w,l)=>Math.max(w,Math.min(250,l.at(-1).d-l[0].d)),0);
    let best;
    for (const line of lines) {
      for (const {d} of line) {
        for (const start of [d,d-span]) {
          if (start<line[0].d-1e-7 || start+span>line.at(-1).d+1e-7) continue;
          const a = interpolate(line,start), b = interpolate(line,start+span);
          const grade = 100*(b.z-a.z)/span;
          if (!best || Math.abs(grade)>Math.abs(best.grade)+1e-9)
            best = {start,span,grade,line};
        }
      }
    }
    return best;
  }

  function analyze(segments) {
    let d = 0, up = 0, down = 0, low = Infinity, high = -Infinity, complete = true;
    const lines = [];
    for (const segment of segments) {
      const line = [];
      let prev;
      for (const p of segment) {
        const step = prev ? distance(prev,p) : 0;
        if (prev && step < 1e-6) continue;
        let [x,y] = mercator(p);
        const last = line.at(-1) || lines.at(-1)?.at(-1);
        if (last) x += Math.round(last.x-x); // unwrap the date line
        d += step;
        line.push({x,y,z:p[2],d});
        prev = p;
      }
      if (line.length<2) continue;
      lines.push(line);
      line.forEach(({z},i) => {
        if (!Number.isFinite(z)) complete = false;
        if (!complete) return;
        low = Math.min(low,z);
        high = Math.max(high,z);
        if (!i) return;
        const rise = z-line[i-1].z;
        up += Math.max(0,rise);
        down += Math.max(0,-rise);
      });
    }
    if (!lines.length) throw Error('No path found. Choose a track or route with at least two different points.');
    return {lines,d,complete,up:complete?up:null,down:complete?down:null,
      low:complete?low:null,high:complete?high:null,steep:complete?steepest(lines):null,
      time:hours(d,complete?up:0)};
  }

  function parseGPX(xml) {
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('GPX files with XML declarations for entities or DTDs are unsupported.');
    const doc = new DOMParser().parseFromString(xml,'application/xml');
    const root = doc.documentElement;
    if (root.localName!=='gpx' || doc.getElementsByTagNameNS('*','parsererror').length)
      throw Error('Could not read GPX. Choose a valid GPX track or route.');
    const children = (node,tag) => Array.from(node.children).filter(e=>e.localName===tag && e.namespaceURI===root.namespaceURI);
    function number(s,max) {
      if (!s?.trim() || !Number.isFinite(+s) || Math.abs(+s)>max) throw Error('Invalid coordinate or elevation in this GPX file.');
      return +s;
    }
    let count = 0;
    function point(el) {
      if (++count>100000) throw Error('Choose a GPX with at most 100,000 points.');
      const z = children(el,'ele')[0]?.textContent;
      return [number(el.getAttribute('lon'),180),number(el.getAttribute('lat'),90),z==null?null:number(z,100000)];
    }
    const tracks = children(root,'trk').flatMap(t=>children(t,'trkseg')).map(s=>children(s,'trkpt')).filter(p=>p.length>1);
    const parts = tracks.length ? tracks : children(root,'rte').map(r=>children(r,'rtept'));
    return parts.map(points=>points.map(point));
  }
  return {distance,hours,analyze,interpolate,mercator,parseGPX};
})();
if (typeof module !== 'undefined') module.exports = Trail;
