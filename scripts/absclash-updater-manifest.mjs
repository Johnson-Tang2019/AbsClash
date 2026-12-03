import { readFile, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'

const [installerArg, notesPath] = process.argv.slice(2)
if (!installerArg) {
  throw new Error(
    'Usage: node scripts/absclash-updater-manifest.mjs <installer> [release-notes.md]',
  )
}

const { version } = JSON.parse(
  await readFile(join(import.meta.dirname, '..', 'package.json'), 'utf8'),
)
const installer = resolve(installerArg)
const name = `AbsClash_${version}_x64-setup.exe`
if (basename(installer) !== name || !(await stat(installer)).isFile()) {
  throw new Error(`Expected the Windows x64 installer ${name}`)
}

const signature = (await readFile(`${installer}.sig`, 'utf8')).trim()
if (!/^[A-Za-z0-9+/]+={0,2}$/.test(signature)) {
  throw new Error('Expected a Base64 Tauri updater signature')
}
const signatureText = Buffer.from(signature, 'base64').toString('utf8')
const trustedComment = signatureText
  .split('\n')
  .find((line) => line.startsWith('trusted comment: '))
if (!trustedComment?.split(/[\t ]+/).includes(`version:${version}`)) {
  throw new Error(`Updater signature is missing the trusted version ${version}`)
}

const asset = {
  signature,
  url: `https://github.com/Johnson-Tang2019/AbsClash/releases/download/v${version}/${name}`,
}
const manifest = {
  version,
  ...(notesPath && {
    notes: (await readFile(notesPath, 'utf8')).replace(/^\uFEFF/, '').trim(),
  }),
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': asset,
    'windows-x86_64-nsis': asset,
  },
}

const output = join(dirname(installer), 'latest.json')
await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`)
console.log(output)
