import { describe, expect, it } from 'vitest'
import { parseAiModeCommand } from './keyword-mode'

describe('parseAiModeCommand', () => {
  it.each(['AI', ' ai ', 'Start AI', 'AI counsellor'])(
    'activates on the exact command %s',
    (text) => expect(parseAiModeCommand(text)).toBe('activate'),
  )

  it.each(['EXIT AI', 'stop ai', 'close ai'])(
    'exits on the exact command %s',
    (text) => expect(parseAiModeCommand(text)).toBe('exit'),
  )

  it.each(['COUNSELLOR', 'human counselor', 'talk to counsellor'])(
    'requests a counsellor on %s',
    (text) => expect(parseAiModeCommand(text)).toBe('counsellor'),
  )

  it.each(['What is AI?', 'railway counselling', 'said hello', '']) (
    'does not treat ordinary text as a command: %s',
    (text) => expect(parseAiModeCommand(text)).toBeNull(),
  )
})

