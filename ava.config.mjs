export default {
  verbose: true,
  // DOM sensor suites share window/document; parallel workers race on listeners.
  serial: true,
  extensions: { 'ts': 'module' },
  nodeArguments: [
    '--import=tsimp',
    '--import=./test/register-dom.mjs',
    '--import=./test/register-verstak-alias.mjs',
    '--no-warnings'
  ],
  files: ['test/**/*.test.ts'],
  timeout: '20s',
  environmentVariables: {
    TSIMP_DIAG: 'ignore',
  }
}
