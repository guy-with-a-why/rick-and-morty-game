export type Season = 'christmas' | 'off'

// Christmas runs from 1 December to Twelfth Night, 6 January, in local time.
export function seasonFor(date: Date, override?: string | null): Season {
  if (override === 'christmas' || override === 'off') return override
  const month = date.getMonth(), day = date.getDate()
  return month === 11 || (month === 0 && day <= 6) ? 'christmas' : 'off'
}
