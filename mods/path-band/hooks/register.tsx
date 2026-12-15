import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Chip, Head } from '../types'
import { fit, gitdirOf, headOf, locationOf, parentOf, sepOf } from './where'

const where = atom({ plugin: 'path-band', key: 'where' } as const, null)
/** thegraph-panel's run as its chip draws (ADR-0099); undefined while that mod is absent. */
const panelChip = { plugin: 'thegraph-panel', key: 'chip' } as const

/** Blank cells at the line's left and right, as usage-band keeps, so the bands share their edges. */
const LEFT = 2
const RIGHT = 1

let home: string | null | undefined

// A chip as thegraph-panel writes it; anything else (an older shape, no run) draws none.
const chipOf = (value: unknown): Chip | null =>
  value !== null &&
  typeof value === 'object' &&
  'head' in value &&
  typeof value.head === 'string' &&
  'conductor' in value &&
  'children' in value &&
  Array.isArray(value.children)
    ? (value as Chip)
    : null

// thegraph-panel's ui.press hook takes each press on the run's buttons, so their own closure has nothing to do.
const pressedByPanel = () => undefined

const statOf = ($: EngineInterface, path: string) => $.fs.stat(path).catch(() => null)

// The working tree holding `dir`: the nearest folder above it with a `.git`, a folder in a
// repository's own tree, a file naming the gitdir in a worktree.
const findTop = async ($: EngineInterface, dir: string): Promise<{ top: string; gitdir: string } | null> => {
  for (let d: string | null = dir; d !== null; d = parentOf(d as string)) {
    const dotGit = `${d.replace(/[\\/]+$/, '')}${sepOf(d)}.git`
    const st = await statOf($, dotGit)
    if (st === null) continue
    if (st.kind === 'dir') return { top: d, gitdir: dotGit }
    const text = await $.fs.read(dotGit).catch(() => '')
    const gitdir = gitdirOf(text, d)
    return gitdir === null ? null : { top: d, gitdir }
  }
  return null
}

const check = async ($: EngineInterface) => {
  const dir = await $.session.cwd()
  const homeDir = home !== undefined ? home : (home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? null)
  const found = await findTop($, dir)
  const headPath = found === null ? null : `${found.gitdir}${sepOf(found.gitdir)}HEAD`
  const st = headPath === null ? null : await statOf($, headPath)
  const head: Head | null = headPath === null || st === null ? null : headOf(await $.fs.read(headPath).catch(() => ''))
  await update($, where, () => ({ path: locationOf(dir, found?.top ?? null, homeDir), head }))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await check($)
    return result
  })

  // /clear, /resume and /branch start $.state over without a session.start.
  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    const result = await next(e)
    await check($)
    return result
  }).catch(($, e, next) => next(e))

  // One line: the working location and its branch, two chips, and while a thegraph run is open
  // its chip, a conductor's children and a worker's way back.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const w = await read($, where)
    if (w === null || e.props.hasSurvey) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    // The main screen reports no clicks: each button's hotkey is drawn after it (ctrl+x tab focuses the band).
    const isMain = e.viewport?.isFullscreen === false
    const shown = fit(w, e.props.bodyColumns - LEFT - RIGHT, chipOf(await read($, panelChip)), isMain)
    const isDetached = w.head !== null && w.head.branch === null
    const hint = (key: string | null) => (isMain && key !== null ? <Text dimColor>{key}</Text> : null)
    return (
      <Box flexDirection="row" paddingLeft={LEFT} paddingRight={RIGHT}>
        <Text wrap="truncate-end">
          <Text backgroundColor="suggestion" color="inverseText">{` ${shown.path} `}</Text>
          {shown.branch !== null && <Text> </Text>}
          {shown.branch !== null && (
            <Text backgroundColor={isDetached ? 'warning' : 'success'} color="inverseText">{` ${shown.branch} `}</Text>
          )}
          {isDetached && <Text dimColor> detached</Text>}
        </Text>
        {shown.chip !== null && <Text> </Text>}
        {shown.chip !== null && (
          <Button key="thegraph" variant="primary" hotkey="g" onPress={pressedByPanel}>
            {shown.chip}
          </Button>
        )}
        {shown.chip !== null && hint('g')}
        {shown.children.map(c => (
          <Box flexDirection="row">
            <Text> </Text>
            {c.address === null ? (
              <Text color={c.state === 'done' ? 'success' : c.state === 'blocked' ? 'warning' : undefined} dimColor={c.state === 'waiting'}>
                {c.text}
              </Text>
            ) : (
              <Button key={`thegraph-worker-${c.address}`} variant="primary" hotkey={c.hotkey ?? undefined} onPress={pressedByPanel}>
                {c.text}
              </Button>
            )}
            {c.address !== null && hint(c.hotkey)}
          </Box>
        ))}
        {shown.back !== null && <Text> </Text>}
        {shown.back !== null && (
          <Button key="thegraph-conductor" hotkey="c" dimColor onPress={pressedByPanel}>
            {shown.back}
          </Button>
        )}
        {shown.back !== null && hint('c')}
      </Box>
    )
  })
}
