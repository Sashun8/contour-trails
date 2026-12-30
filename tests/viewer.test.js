const test=require('node:test');
const assert=require('node:assert/strict');
const run=require('../tools/record.cjs');
const fs=require('node:fs');
const vm=require('node:vm');
test('all four routes, focus, unit conversion and local track on narrow and wide displays',()=>{
  for(const size of [[320,300,294,125],[970,621,902,154]]) {
    const snaps=run(...size);
    assert.deepEqual(snaps.map(s=>s.strings.name),['Half Dome','South Kaibab','Manitou Incline','Barr Trail']);
  }
});
test('offline cache list resolves to local files and includes the viewer dependencies',()=>{
  const src=fs.readFileSync(__dirname+'/../app/sw.js','utf8');
  const scope='https://example.invalid/contour/';
  const urls=vm.runInNewContext(src+'\nurls',{self:{registration:{scope},addEventListener(){}},URL});
  for(const url of urls) {
    assert.ok(url.startsWith(scope));
    assert.ok(fs.existsSync(__dirname+'/../app/'+url.slice(scope.length)));
  }
  for(const path of ['index.html','style.css','trail.js','plots.js','app.js','data/routes.js']) assert.ok(urls.includes(scope+path));
});
test('portable HTML has matching CSP digests, embedded maps and current app code',()=>{
  const {createHash}=require('node:crypto');
  const app=__dirname+'/../app/';
  const html=fs.readFileSync(app+'Contour.html','utf8');
  const content=Array.from(html.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g),m=>m[2]);
  assert.equal(content.length,5);
  for(const body of content) {
    const digest=createHash('sha256').update(body).digest('base64');
    assert.ok(html.includes("'sha256-"+digest+"'"));
  }
  for(const asset of ['style.css','trail.js','plots.js','app.js','data/routes.js'])
    assert.ok(html.includes(fs.readFileSync(app+asset,'utf8')));
  for(const id of ['dome','barr','incline','kaibab'])
    assert.ok(html.includes(fs.readFileSync(app+'data/'+id+'.jpg').toString('base64')));
  assert.doesNotMatch(html,/<script src=|<script defer|rel="stylesheet"/);
});
