export type Lift = { pointerType: string; timeStamp: number }

// A click this soon after a touch press is the browser's echo of it.
const echo = 600

// A touch presses on release, wherever it lifts: a rotation with the finger down moves the button from under it,
// and the browser may then never send a click. Mouse and keyboard press on click.
export function onPress(press: () => void) {
  let touched = -Infinity
  return {
    lift(e: Lift) {
      if (e.pointerType !== 'touch') return
      touched = e.timeStamp
      press()
    },
    click(e: { timeStamp: number }) {
      if (e.timeStamp - touched > echo) press()
    },
  }
}
