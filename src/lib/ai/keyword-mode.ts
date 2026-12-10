export type AiModeCommand = 'activate' | 'exit' | 'counsellor'

const ACTIVATE = new Set(['ai', 'start ai', 'ai counsellor', 'ai counselor'])
const EXIT = new Set(['exit ai', 'stop ai', 'close ai'])
const COUNSELLOR = new Set([
  'counsellor',
  'counselor',
  'human counsellor',
  'human counselor',
  'talk to counsellor',
  'talk to counselor',
])

/** Exact, case-insensitive control commands. Exact matching avoids turning
 * ordinary questions containing the letters "ai" into mode changes. */
export function parseAiModeCommand(text: string): AiModeCommand | null {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, ' ')
  if (ACTIVATE.has(normalized)) return 'activate'
  if (EXIT.has(normalized)) return 'exit'
  if (COUNSELLOR.has(normalized)) return 'counsellor'
  return null
}

export const AI_MODE_WELCOME =
  'Tab India AI counsellor is now active. Ask me about eligibility, colleges, cutoffs, fees or counselling rules. Type COUNSELLOR anytime to speak with our team.'

export const AI_MODE_EXITED =
  'AI mode has been closed. You can type AI anytime to start it again.'

export const AI_MODE_COUNSELLOR =
  'AI mode has been closed and your conversation has been sent to a Tab India counsellor.'

