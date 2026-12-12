import { chromium } from 'playwright'
import { existsSync } from 'node:fs'

// Respect an explicitly selected browser first. A normal Windows install also
// has Edge, so contributors can run the suite without another browser download.
export function launchBrowser() {
  if (process.env.CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  if (process.platform === 'win32' && !existsSync(chromium.executablePath())) {
    const edge = (process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)') + '/Microsoft/Edge/Application/msedge.exe'
    if (existsSync(edge)) return chromium.launch({ executablePath: edge })
  }
  return chromium.launch()
}
