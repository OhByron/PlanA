import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{jsx,tsx}'],
    ...react.configs.flat.recommended,
    settings: { react: { version: 'detect' } },
  },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      // New JSX transform — React doesn't need to be in scope just for JSX.
      'react/react-in-jsx-scope': 'off',
      // TypeScript already covers prop validation; PropTypes is dead.
      'react/prop-types': 'off',
      // Stylistic only — we don't fuss about quotes inside JSX text nodes.
      'react/no-unescaped-entities': 'off',
      // React Compiler-aware rules from eslint-plugin-react-hooks@7 are
      // strict by design (they flag patterns the compiler can't optimize,
      // not just bugs). Keep the bug-catchers (rules-of-hooks,
      // exhaustive-deps) as errors; demote the compiler-only ones to
      // warnings so they're visible without blocking merges.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
    },
  },
);
