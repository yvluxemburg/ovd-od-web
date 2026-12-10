import assert from 'node:assert/strict'
import {test} from 'node:test'
import {getGrip,listGripCandidates,normalizeGrip} from '../services/push/grip.mjs'

const now=Date.parse('2026-04-04T10:15:00Z')
const detail={
  id:'test-grip-1',grip_level:2,title:'Brandweer GRIP 2',observed_at:'2026-04-04T10:14:00Z',
  location:{city:'Utrecht',latitude:52.09,longitude:5.12},_links:{html:'/utrecht/test-grip-1'},
}

test('registreert alleen verse, expliciete GRIP-niveaus met geldige provincie en herkomst',()=>{
  assert.deepEqual(normalizeGrip(detail,{id:'bron-a'},'26',now),{
    id:'test-grip-1',group:'bron-a',level:2,province:'26',city:'Utrecht',
    at:Date.parse(detail.observed_at),sourceUrl:'https://zwaailicht.nl/utrecht/test-grip-1',
  })
  for(const sample of [
    {...detail,grip_level:null},{...detail,grip_level:0},{...detail,grip_level:6},
    {...detail,observed_at:'2026-04-04T09:00:00Z'},{...detail,_links:{html:'https://example.com/'}},
    {...detail,_links:{}},{...detail,title:'Afschaling naar GRIP 2'},
  ])assert.equal(normalizeGrip(sample,null,'26',now),null)
  assert.equal(normalizeGrip(detail,{title:'GRIP 2-systeemtest'},'26',now),null)
  assert.equal(normalizeGrip(detail,null,null,now),null)
})

test('verifieert het niveau bij de melding en bepaalt de provincie aan de hand van PDOK',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input)
    calls.push(url)
    if(url.pathname.endsWith('/alerts'))return Response.json({results:[
      {id:'test-grip-1',incident_type:{id:'grip'}},{id:'geen-grip',incident_type:{id:'fire'}},
    ]})
    if(url.pathname.endsWith('/test-grip-1'))return Response.json(detail)
    if(url.pathname.endsWith('/incident'))return new Response(null,{status:404})
    return Response.json({features:[{properties:{code:'26',naam:'Utrecht'}}]})
  })
  assert.deepEqual(await listGripCandidates(now),['test-grip-1'])
  const result=await getGrip('test-grip-1',now)
  assert.equal(result?.province,'26')
  assert.equal(result?.level,2)
  assert.equal(calls[0].searchParams.get('incident_type'),'major')
  assert.equal(calls[3].searchParams.get('QUERY_LAYERS'),'Provinciegebied')
})
