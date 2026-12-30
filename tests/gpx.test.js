const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const T=require('../app/trail');
// Node has no DOMParser. Translate fixture XML into the DOM fields the app reads.
// The browser's own XML parser is covered by the manual check in HANDOFF.md.
global.DOMParser=class {
  parseFromString(xml) {
    const convert=`
from xml.etree import ElementTree as ET
import json,sys
def node(el):
 ns,_,name=el.tag.rpartition('}')
 return dict(localName=name,namespaceURI=ns[1:],textContent=el.text or '',attributes=el.attrib,children=list(map(node,el)))
try: print(json.dumps(node(ET.fromstring(sys.stdin.read()))))
except ET.ParseError: print('{"localName":"parsererror","children":[]}')
`;
    function hydrate(node) {
      node.getAttribute=name=>node.attributes[name]??null;
      node.children.forEach(hydrate);
      return node;
    }
    return {documentElement:hydrate(JSON.parse(execFileSync('python3',['-B','-c',convert],{input:xml}))),
      getElementsByTagNameNS:()=>[]};
  }
};
test('namespaced GPX segments, track preferred over duplicate route',()=>{
  const xml=`<g:gpx xmlns:g="http://www.topografix.com/GPX/1/1">
  <g:trk>
    <g:trkseg><g:trkpt lat="0" lon="0"><g:ele>50</g:ele></g:trkpt>
     <g:trkpt lat="0" lon="0.001"><g:ele>75</g:ele></g:trkpt></g:trkseg>
    <g:trkseg><g:trkpt lat="1" lon="0"><g:ele>100</g:ele></g:trkpt>
     <g:trkpt lat="1" lon="0.001"><g:ele>90</g:ele></g:trkpt></g:trkseg>
  </g:trk><g:rte><g:rtept lat="40" lon="41"/></g:rte></g:gpx>`;
  const a=T.analyze(T.parseGPX(xml));
  assert.equal(a.lines.length,2);
  assert.equal(a.up,25);assert.equal(a.down,10);
  assert.ok(Math.abs(a.d-222.37)<.1);
});
test('route only, partial elevations, no accidental use of extensions',()=>{
  const xml='<gpx><rte><rtept lat="0" lon="0"><ele>1</ele></rtept><rtept lat="0" lon="1"><extensions><ele>20</ele></extensions></rtept></rte></gpx>';
  assert.deepEqual(T.parseGPX(xml),[[[0,0,1],[1,0,null]]]);
});
test('rejects unsafe, malformed, incomplete and out-of-range input',()=>{
  for(const xml of ['<!DOCTYPE gpx><gpx/>','<gpx>','<other/>','<gpx><rte><rtept lat="12"/></rte></gpx>','<gpx><rte><rtept lat="95" lon="0"/></rte></gpx>'])
    assert.throws(()=>T.parseGPX(xml));
});
