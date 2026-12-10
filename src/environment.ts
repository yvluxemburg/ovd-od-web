import {localNamespaces,type BuildInfo} from './buildTargets'

declare const __OVD_BUILD__:Omit<BuildInfo,'serviceWorker'>
export const buildInfo=__OVD_BUILD__
export const scopePath=new URL('./',document.baseURI).pathname
export const namespaces=localNamespaces(buildInfo.environment,scopePath)
