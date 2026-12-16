import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // Suites share a test database; the first-admin rule queries all users.
    // Avoid overlapping temporary admin accounts across suites.
    fileParallelism: false,
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
  },
});
