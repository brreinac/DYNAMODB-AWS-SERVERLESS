module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  collectCoverageFrom: ['src/**/*.ts', '!src/handlers/**', '!src/**/index.ts'],
  coverageThreshold: {
    global: { lines: 60, functions: 60, statements: 60, branches: 50 },
  },
};
