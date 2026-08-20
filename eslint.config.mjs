import js from '@eslint/js';

export default [
  js.configs.recommended,
  {
    ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
];
