// Optional export for devices where moving a folder of linked assets is awkward.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const dir=__dirname+'/../app/';
const read=name=>fs.readFileSync(dir+name,'utf8');
const hash=body=>"'sha256-"+createHash('sha256').update(body).digest('base64')+"'";
const css=read('style.css');
let html=read('index.html');
const scripts=[];
html=html.replace(/<script defer src="([^"]+)"><\/script>/g,(_,name)=>{
  let js=read(name);
  if(name==='data/routes.js') {
    const imgs={};
    for(const id of ['dome','kaibab','incline','barr'])
      imgs[id]='data:image/jpeg;base64,'+fs.readFileSync(dir+'data/'+id+'.jpg').toString('base64');
    js+='\n{const images='+JSON.stringify(imgs)+';for(const r of trails) r.image=images[r.id];}\n';
  }
  if(/<\/script/i.test(js)) throw Error('Unexpected script delimiter');
  scripts.push(js);
  return '';
});
html=html.replace("script-src 'self'","script-src "+scripts.map(hash).join(' '))
  .replace("style-src 'self'","style-src "+hash(css))
  .replace("img-src 'self' data:; worker-src 'self'","img-src data:; worker-src 'none'")
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('</body>',()=>scripts.map(s=>'<script>'+s+'</script>').join('\n')+'\n</body>');
fs.writeFileSync(dir+'Contour.html',html);
