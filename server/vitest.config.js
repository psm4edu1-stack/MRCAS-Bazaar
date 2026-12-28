export default {
  test: {
    include: ['tests/**/*.test.js'],
    pool: 'threads',
    maxWorkers: 2,
    testTimeout: 30000,
  },
};
