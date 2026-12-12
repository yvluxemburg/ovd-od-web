import test from 'node:test'
import assert from 'node:assert/strict'
import pkg from '../package.json' with {type:'json'}
import {resolveBuild,localNamespaces} from '../src/buildTargets.ts'
import {assertTransition} from '../scripts/validate-release.mjs'

const commit='ad'.repeat(20)
function release(version,storageSchema=1,rollbackCompatibility=1){
  return {...resolveBuild({OVD_ENVIRONMENT:'production',OVD_VERSION:version,OVD_COMMIT:commit}).info,
    storageSchema,rollbackCompatibility,serviceWorker:'ovd3-production-'+'ab'.repeat(12)}
}
test('productie accepteert alleen stabiele versies en een traceerbare commit',()=>{
  assert.throws(()=>resolveBuild({OVD_ENVIRONMENT:'production'}))
  assert.throws(()=>resolveBuild({OVD_ENVIRONMENT:'production',OVD_COMMIT:commit},'3.0.0'))
  assert.throws(()=>resolveBuild({OVD_ENVIRONMENT:'production',OVD_VERSION:'3.0.0',OVD_COMMIT:'local'}))
  assert.equal(release('3.0.0').basePath,'/ovd-od-production/')
})
test('DEV en TEST gebruiken de pakketversie tenzij een ontwikkelversie is opgegeven',()=>{
  assert.equal(resolveBuild({},pkg.version).info.version,pkg.version)
  assert.equal(resolveBuild({OVD_ENVIRONMENT:'test'},pkg.version).info.version,pkg.version)
  assert.equal(resolveBuild({OVD_VERSION:'3.0.0-rc.1'},pkg.version).info.version,'3.0.0-rc.1')
})
test('DEV behoudt de 2.0-database terwijl productie aparte opslag gebruikt',()=>{
  const dev=localNamespaces('development','/ovd-od-web/')
  assert.equal(dev.database,'ovd-od-demo-/ovd-od-web')
  assert.notEqual(dev.database,localNamespaces('production','/ovd-od-production/').database)
  assert.notEqual(dev.push,localNamespaces('production','/ovd-od-production/').push)
})
test('vrijgave en rollback blokkeren verkeerde versies en onveilige gegevensdowngrades',()=>{
  assert.doesNotThrow(()=>assertTransition(release('3.0.0'),null,false,true))
  assert.throws(()=>assertTransition(release('3.0.0'),null,false,false))
  assert.doesNotThrow(()=>assertTransition(release('3.10.0'),release('3.9.4'),false,false))
  assert.doesNotThrow(()=>assertTransition(release('3.0.0'),release('3.0.1'),true,false))
  assert.throws(()=>assertTransition(release('3.0.0'),release('3.0.1',2),true,false))
  assert.throws(()=>assertTransition(release('3.0.0'),release('3.0.1',1,2),true,false))
})
