export default [
  {
    files: ['src/**/*.js', 'tools/**/*.mjs', 'test/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { window: 'readonly', document: 'readonly', performance: 'readonly', requestAnimationFrame: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', console: 'readonly', localStorage: 'readonly', navigator: 'readonly', location: 'readonly', innerWidth: 'readonly', innerHeight: 'readonly', devicePixelRatio: 'readonly', addEventListener: 'readonly', URLSearchParams: 'readonly', Image: 'readonly', process: 'readonly', __LITE__: 'readonly', structuredClone: 'readonly', AudioContext: 'readonly', OfflineAudioContext: 'readonly', MediaRecorder: 'readonly', WebSocket: 'readonly', Blob: 'readonly', URL: 'readonly', matchMedia: 'readonly', PerformanceObserver: 'readonly', speechSynthesis: 'readonly', SpeechSynthesisUtterance: 'readonly', getComputedStyle: 'readonly', KeyboardEvent: 'readonly', Buffer: 'readonly' } },
    rules: { 'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none' }], 'no-dupe-keys': 'error', 'no-unreachable': 'error' },
  },
];
