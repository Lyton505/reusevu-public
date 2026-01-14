const parser = require('@typescript-eslint/parser');

module.exports = [
    {
        files: ['**/*.ts', '**/*.tsx'],
        ignores: ['**/.next/**', '.next/', '**/dist/**', '**/node_modules/**'],
        languageOptions: {
            parser: parser,
            parserOptions: {
                globals: {
                    console: 'readonly',
                    window: 'readonly',
                    document: 'readonly',
                    process: 'readonly',
                },
                ecmaVersion: 'latest',
                sourceType: 'module',
                project: [
                    './tsconfig_base.json',
                    './apps/*/tsconfig.json',
                    './packages/*/tsconfig.json',
                ],
            },
        },
        rules: {
            'prefer-const': 'warn',
            'no-constant-binary-expression': 'error',
            'no-duplicate-imports': 'error',
            'no-unused-vars': 'warn',
            'no-redeclare': 'error',
            'no-var': 'error',
            'prefer-arrow-callback': 'error',
            eqeqeq: ['error', 'always'],
        },
    },
];
