import {defineConfig,devices} from '@playwright/test'
const runtime=globalThis as typeof globalThis & {process?:{env:Record<string,string|undefined>}}
const channel=runtime.process?.env.OVD_TEST_BROWSER
export default defineConfig({
  testDir:'./tests/e2e',timeout:45000,workers:2,
  use:{baseURL:'http://127.0.0.1:4173',trace:'retain-on-failure',channel},
  projects:[
    {name:'desktop',use:{...devices['Desktop Chrome']}},
    {name:'mobiel',use:{...devices['Pixel 7']}},
    {name:'tablet',use:{...devices['iPad Mini'],defaultBrowserType:'chromium'}},
  ],
  webServer:{command:'node scripts/preview.mjs',url:'http://127.0.0.1:4173/ovd-od/',reuseExistingServer:true},
})
