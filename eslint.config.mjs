import globals from 'globals'
import babelParser from '@babel/eslint-parser'
import neostandard from 'neostandard'
import react from 'eslint-plugin-react'

import local from './eslint-rules/no-key-in-jsx-spread.mjs'

export default [
  {
    ignores: ['dist/**/*', '.yarn/**/*']
  },
  ...neostandard({
    noJsx: true
  }),
  {
    ...react.configs.flat.recommended,
    files: ['**/*.{js,mjs,jsx}']
  },
  {
    files: ['**/*.{js,mjs,jsx}'],
    languageOptions: {
      globals: { ...globals.browser },
      parser: babelParser,
      ecmaVersion: 12,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
        requireConfigFile: false
      }
    },
    settings: {
      react: { version: 'detect' }
    },
    plugins: { local },
    rules: {
      'local/no-key-in-jsx-spread': 'error',
      // MUI is gone from this lib: every control is a house primitive in
      // src/primitives painted from the --rt-* tokens (STYLE.md § Primitives).
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@mui/*', '@emotion/*'],
              message:
                'Use a house primitive from src/primitives (STYLE.md § Primitives).'
            }
          ]
        }
      ],
      camelcase: 'off',
      curly: 'off',
      '@stylistic/indent': 'off',
      '@stylistic/multiline-ternary': 'off',
      '@stylistic/generator-star-spacing': [
        'error',
        { before: false, after: true }
      ],
      '@stylistic/space-before-function-paren': [
        'error',
        { anonymous: 'always', named: 'never', asyncArrow: 'always' }
      ]
    }
  },
  {
    files: ['test/**/*.{mjs,jsx}'],
    rules: {
      'no-unused-expressions': 'off'
    }
  }
]
