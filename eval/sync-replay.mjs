// Regenerate the offline demo from the same game. No runtime build step.
import { readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { check: { type: 'boolean' } } })
const index = new URL('../index.html', import.meta.url)
const replay = new URL('../replay.html', import.meta.url)
const match = { n: ['我不饿','你吃吧','我就尝尝','我在减肥'], s: 2704, a: [] }
const source = await readFile(index, 'utf8')
const marker = '<meta name="match" content="">'
if (source.split(marker).length !== 2) throw Error('Missing or ambiguous replay marker')
const clip = source.replace(marker, '<meta name="match" content="'+encodeURIComponent(JSON.stringify(match))+'">')
if (values.check) {
  const normalize = s => s.replaceAll('\r\n', '\n')
  if (normalize(await readFile(replay,'utf8')) !== normalize(clip)) {
    throw Error('Replay is out of date. Run npm run sync:replay.')
  }
} else await writeFile(replay, clip)
