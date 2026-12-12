export const storageSchema=1
// Raise when a release writes data older readers cannot safely preserve.
export const rollbackCompatibility=10
const stableVersion=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const developmentVersion=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-(dev|alpha|beta|rc)\.(0|[1-9]\d*)$/
export const buildTargets={
  development:{name:'OvD-OD DEV',shortName:'OvD-OD DEV',basePath:'/ovd-od-web/',manifestId:'./',cachePrefix:'ovd3-dev-',icon:'dev'},
  test:{name:'OvD-OD TEST',shortName:'OvD-OD TEST',basePath:'/ovd-od-test/',manifestId:'./?pwa=test',cachePrefix:'ovd3-test-',icon:'dev'},
  production:{name:'OvD-OD',shortName:'OvD-OD',basePath:'/ovd-od-production/',manifestId:'./?pwa=production',cachePrefix:'ovd3-production-',icon:'app'},
} as const
export type Environment=keyof typeof buildTargets
export type BuildInfo={
  environment:Environment; name:string; version:string; buildId:string; commit:string; builtAt:string; basePath:string;
  storageSchema:number; rollbackCompatibility:number; serviceWorker:string;
}
export function resolveBuild(env:Record<string,string|undefined>,packageVersion?:string){
  const environment=env.OVD_ENVIRONMENT??'development'
  if(environment!=='development'&&environment!=='test'&&environment!=='production')throw Error('Onbekende OvD-OD-omgeving.')
  const target=buildTargets[environment]
  const version=env.OVD_VERSION??(environment==='production'?undefined:packageVersion)
  const commit=env.OVD_COMMIT??'local'
  const buildId=env.OVD_BUILD_ID??'local'
  const builtAt=env.OVD_BUILT_AT??new Date().toISOString()
  if(!version||!(environment==='production'?stableVersion:developmentVersion).test(version))throw Error('Ongeldige versie voor '+environment)
  if((environment==='production'||commit!=='local')&&!/^[a-f0-9]{40}$/.test(commit))throw Error('Een volledige broncommit is vereist.')
  if(!/^[a-zA-Z0-9.-]{1,60}$/.test(buildId)||!Number.isFinite(Date.parse(builtAt)))throw Error('Ongeldige buildmetadata.')
  return {target,info:{environment,name:target.name,version,commit,buildId,builtAt,basePath:target.basePath,storageSchema,rollbackCompatibility} satisfies Omit<BuildInfo,'serviceWorker'>}
}

export function localNamespaces(environment:Environment,scopePath:string){
  const path=scopePath.replace(/\/$/,'')
  if(environment==='development')return {database:'ovd-od-demo-'+path,push:'ovd-od-push-device'}
  return {database:'ovd3-'+environment+'-local',push:'ovd3-'+environment+'-push-device'}
}
