// Que hoy sea otro día, sin parar el reloj: las esperas siguen su curso.
//
// Se deshace con `jest.useRealTimers()`.
export function fingirHoy(instante: string): void {
  jest.useFakeTimers({
    now: new Date(instante),
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  });
}
