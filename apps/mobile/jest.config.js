/**
 * Jest runs from the mobile app because it already carries the `jest-expo`
 * preset and the Babel transform that handles TypeScript and JSX. Domain tests
 * for `@bura/core` live here too rather than duplicating that toolchain in the
 * package.
 */

module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@bura/core$': '<rootDir>/../../packages/core/src/index.ts',
    '^@bura/core/(.*)$': '<rootDir>/../../packages/core/src/$1',
  },
  testMatch: ['<rootDir>/__tests__/**/*.test.ts', '<rootDir>/__tests__/**/*.test.tsx'],
  collectCoverageFrom: [
    '<rootDir>/src/**/*.{ts,tsx}',
    '<rootDir>/../../packages/core/src/**/*.ts',
  ],
};
