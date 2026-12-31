export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Position from 0 to 1 of a lightly damped spring after `seconds`. */
export function spring(seconds: number, frequency: number, damping = 0.85) {
  const damped = frequency * Math.sqrt(1 - damping * damping);
  return (
    1 -
    Math.exp(-damping * frequency * seconds) *
      (Math.cos(damped * seconds) + ((damping * frequency) / damped) * Math.sin(damped * seconds))
  );
}
