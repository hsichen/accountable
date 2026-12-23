import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  // course/ is the course's own material, and docs/mockups/ holds throwaway designs.
  // .claude/worktrees/ holds other sessions' copies of the repo, each checked in its own folder.
  {
    ignores: [
      '**/node_modules/',
      '**/dist/',
      'test-results/',
      'playwright-report/',
      'course/',
      'docs/',
      '.venv/',
      'coverage/',
      '.claude/worktrees/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  // The React rules are for the app. The end-to-end tests aren't React, and Playwright's own
  // `use` looks like a hook to them.
  { files: ['frontend/src/**'], ...reactHooks.configs.flat.recommended },
  { files: ['frontend/src/**'], ...jsxA11y.flatConfigs.recommended },
  {
    // Playwright needs a fixture's first argument to be destructured, even when it's empty.
    files: ['e2e/**'],
    rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
  },
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: { complexity: ['error', 15] },
  },
  // Last, so formatting is left to Prettier.
  prettier,
)
