const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../app/trail.js');
const fs = require('node:fs');
const vm = require('node:vm');
const near = (actual,expected,eps=1e-6)=>assert.ok(Math.abs(actual-expected)<eps,actual+' vs '+expected);
const point = (meters,z) => [meters*180/(6371008.8*Math.PI),0,z];

test('one equatorial degree and an antimeridian crossing',()=>{
  near(T.distance([0,0],[1,0]),111195.08,.01);
  near(T.distance([179.5,0],[-179.5,0]),111195.08,.01);
});
test('positive steps only, repeated coordinate ignored, descent separate',()=>{
  const a = T.analyze([[[0,0,10],[0,0,200],point(100,30),point(200,5),point(300,15)]]);
  near(a.up,30); near(a.down,25); near(a.d,300);
});
test('5 km + 600 m takes two hours, 2.5 km flat takes 30 minutes',()=>{
  near(T.hours(5000,600),2);
  near(T.hours(2500,0),.5);
  near(T.analyze([[point(0,0),point(5000,600)]]).time,2);
});
test('steepest window can end at a vertex between samples of the start',()=>{
  const a = T.analyze([[point(0,0),point(100,10),point(300,50),point(700,30)]]);
  near(a.steep.start,50); near(a.steep.grade,18);
});
test('separate segments have no connecting distance or climb',()=>{
  const a = T.analyze([[point(0,10),point(100,0)],[point(5000,600),point(5100,602)]]);
  near(a.d,200); near(a.up,2); near(a.steep.grade,-10); near(a.steep.span,100);
});
test('no elevations yields pace only, invalid routes fail',()=>{
  const a = T.analyze([[point(0,1),point(1000,null)]]);
  assert.equal(a.up,null); assert.equal(a.steep,null); near(a.time,.2);
  assert.throws(()=>T.analyze([[[1,2],[1,2]]]),/No path/);
});
test('real lines stay on the map and agree with source lengths',()=>{
  const data = fs.readFileSync(__dirname+'/../app/data/routes.js','utf8');
  const routes = vm.runInNewContext(data+'\ntrails');
  assert.equal(routes.length,4);
  for (const route of routes) {
    const a = T.analyze([route.points]);
    near(a.d,({dome:11350,kaibab:10447,incline:1327,barr:19039})[route.id],3);
    const [l,t,w,h] = route.bounds;
    assert.ok(a.lines[0].every(p=>p.x>=l && p.x<=l+w && p.y>=t && p.y<=t+h));
    assert.ok(a.complete && a.high>a.low && Number.isFinite(a.steep.grade));
  }
});
