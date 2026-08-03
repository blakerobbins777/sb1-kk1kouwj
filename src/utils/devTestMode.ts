/**
 * Centralized Development Testing Mode flag.
 *
 * Active only when BOTH:
 *   1. VITE_DEV_TEST_MODE env var is explicitly "true"
 *   2. Vite's built-in DEV flag is true (i.e. running under `vite dev`)
 *
 * Fails closed: in a production build (`vite build`) `import.meta.env.DEV`
 * is false, so this is always false even if the env var leaks into the build.
 */
export const isDevTestMode: boolean =
  import.meta.env.VITE_DEV_TEST_MODE === 'true' && import.meta.env.DEV;
