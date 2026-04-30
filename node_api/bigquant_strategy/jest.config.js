export default {
  testEnvironment: 'node',
  rootDir: '../..',
  testMatch: ['**/bigquant_strategy/tests/**/*.test.js'],
  transform: {
    '^.+\\.js$': 'babel-jest'
  },
  collectCoverageFrom: [
    'bigquant_strategy/request/**/*.js',
    'bigquant_strategy/lib/**/*.js',
    'bigquant_strategy/browser/**/*.js',
    '!**/node_modules/**',
    '!**/tests/**',
    '!**/data/**'
  ],
  coverageDirectory: 'bigquant_strategy/coverage',
  verbose: true,
  moduleFileExtensions: ['js', 'mjs'],
  testPathIgnorePatterns: ['/node_modules/', '/data/']
};