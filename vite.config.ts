import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  resolve: {
    tsconfigPaths: true,
  },
  server: { host: '0.0.0.0', port: 5300, strictPort: true, allowedHosts: true },
  preview: {
    host: '0.0.0.0',
    port: 5300,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    // Hashed bundles live apart from public/assets (the room's unhashed 3D assets), so /_app/* can be cached forever.
    assetsDir: '_app',
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
  lint: {
    plugins: ['oxc', 'typescript', 'unicorn', 'react', 'import', 'jsx-a11y'],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    categories: {
      correctness: 'error',
      suspicious: 'warn',
    },
    env: { builtin: true, browser: true },
    ignorePatterns: ['dist/**', '.alchemy/**', 'node_modules/**', 'public/**'],
    rules: {
      'no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'none',
        },
      ],
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'warn',
      'react/jsx-key': 'error',
      'react/jsx-no-duplicate-props': 'error',
      'react/no-children-prop': 'error',
      'react/no-danger-with-children': 'error',
      'react/no-unknown-property': 'off',
      'react/react-in-jsx-scope': 'off',
      'typescript/no-explicit-any': 'error',
      'typescript/ban-ts-comment': 'error',
      'typescript/no-non-null-asserted-optional-chain': 'error',
      'typescript/no-unsafe-function-type': 'error',
      'typescript/prefer-as-const': 'error',
      // switch-based returns over exhaustive unions are checked by TypeScript itself
      'typescript/consistent-return': 'off',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    overrides: [
      {
        files: ['scripts/**', 'alchemy.run.ts', 'vite.config.ts', 'tests/**'],
        env: { node: true },
      },
      {
        files: ['tests/**'],
        rules: { 'typescript/no-unsafe-type-assertion': 'off' },
      },
      {
        // The room mutates refs and three.js objects outside render and does not use the React Compiler.
        // Keep warnings visible for asset loads, store/nav methods and accessibility.
        files: ['src/**'],
        rules: {
          'react/refs': 'off',
          'react/immutability': 'off',
          'react/globals': 'off',
          'react/set-state-in-effect': 'off',
          'react/preserve-manual-memoization': 'off',
          'typescript/no-floating-promises': 'warn',
          'typescript/unbound-method': 'warn',
          'typescript/await-thenable': 'warn',
          'typescript/no-unsafe-type-assertion': 'off',
          'no-underscore-dangle': 'off',
          'no-unused-vars': 'warn',
          'jsx-a11y/click-events-have-key-events': 'warn',
          'jsx-a11y/no-static-element-interactions': 'warn',
          'jsx-a11y/prefer-tag-over-role': 'warn',
          'jsx-a11y/alt-text': 'warn',
          'jsx-a11y/no-noninteractive-tabindex': 'warn',
        },
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    printWidth: 80,
    tabWidth: 2,
    semi: true,
    singleQuote: true,
    bracketSpacing: true,
    arrowParens: 'always',
    sortPackageJson: false,
    ignorePatterns: ['public/**', 'index.html', 'dist/**', '.alchemy/**'],
    overrides: [
      {
        // Preserve module evaluation order in the room app.
        files: ['src/**'],
        options: { printWidth: 120 },
      },
      {
        files: [
          'lib/**',
          'tests/**',
          'worker/**',
          'scripts/prerender.ts',
          'alchemy.run.ts',
        ],
        options: {
          sortImports: {
            groups: [
              ['builtin', 'external'],
              'unknown',
              'parent',
              ['sibling', 'index'],
            ],
          },
        },
      },
    ],
  },
});
