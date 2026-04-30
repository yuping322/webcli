export default {
  testEnvironment: 'node',
  rootDir: '../../',
  testMatch: ['**/tests/10jqka_backtest/**/*.test.js'],
  collectCoverageFrom: [
    '**/*.js',
    '!**/node_modules/**',
    '!**/tests/**',
    '!**/tmp/**',
    '!**/data/**'
  ],
  coverageDirectory: 'coverage',
  verbose: true,
  transform: {},
  moduleFileExtensions: ['js', 'mjs'],
  testPathIgnorePatterns: ['/node_modules/', '/tmp/'],
  globals: {
    'jest': {
      'isolatedModules': true
    }
  }
};