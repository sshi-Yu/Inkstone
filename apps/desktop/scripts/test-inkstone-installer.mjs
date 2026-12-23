/** Exercise the preview NSIS settings with a disposable per-user identity and two small packages. */
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { INKSTONE_PREVIEW_ID } from '../src/inkstone/preview.ts'
import { createElectronBuilderConfig } from './electron-builder-config.mjs'
import { scrubWindowsSigningEnvironment } from './windows-sign.mjs'

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Expected Windows x64')
const require = createRequire(import.meta.url)
const { build, Platform, Arch } = require('electron-builder')
const { getMakeNsisPath } = require('app-builder-lib/out/toolsets/windows.js')
const execute = promisify(execFile)
const appRoot = fileURLToPath(new URL('..', import.meta.url))
const guid = randomUUID()
const productName = `InkstoneTest-${guid}`
const outputRoot = join(appRoot, '.desktop-build', 'installer-tests')
await mkdir(outputRoot, { recursive: true })
const output = await mkdtemp(join(outputRoot, 'preview-'))
const payload = join(output, 'payload')
await mkdir(join(payload, 'resources'), { recursive: true })
process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
process.env.ELECTRON_BUILDER_7Z_FILTER = 'BCJ'
const env = scrubWindowsSigningEnvironment(process.env)
const compiler = await getMakeNsisPath()
const source = join(output, 'payload.nsi')
await writeFile(source, `Unicode true
RequestExecutionLevel user
Name "${productName}"
OutFile "payload\\${productName}.exe"
SilentInstall silent
Section
  FileOpen $0 "$EXEDIR\\launched.txt" w
  FileClose $0
SectionEnd
`)
await execute(compiler.path, ['/V2', source], { cwd: output, windowsHide: true, env: { ...env, ...compiler.env } })
for (const version of ['1.0.0', '1.1.0']) {
  const config = createElectronBuilderConfig({ DSH_DESKTOP_APP_ID: INKSTONE_PREVIEW_ID, DSH_DESKTOP_UNSIGNED: '1' })
  if (config.nsis.runAfterFinish || config.nsis.perMachine || config.nsis.allowElevation || config.nsis.include
    || config.protocols.length || config.publish) throw new Error('Expected an isolated per-user preview installer')
  await writeFile(join(payload, 'version.txt'), version)
  await build({
    projectDir: appRoot, prepackaged: payload, targets: Platform.WINDOWS.createTarget(['nsis'], Arch.x64), publish: 'never',
    config: {
      ...config, appId: productName, productName, directories: { output: join(output, version) },
      extraMetadata: { ...config.extraMetadata, name: productName.toLowerCase(), productName, version, dshDesktopAppId: productName },
      artifactName: 'inkstone-test.exe', nsis: { ...config.nsis, guid },
      beforeBuild: undefined, beforePack: undefined, afterPack: undefined, afterSign: undefined, artifactBuildCompleted: undefined,
    },
  })
}
process.stdout.write(`Installer test artifacts: ${output}\n`)
const result = await execute('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
  join(appRoot, 'tests', 'inkstone-installer-smoke.ps1'), '-OutputDirectory', output, '-Identity', guid],
{ env, windowsHide: true, timeout: 240_000 })
process.stdout.write(result.stdout)
