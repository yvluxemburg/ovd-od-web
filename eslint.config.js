import tseslint from 'typescript-eslint'
export default [{ ignores: ['dist/**','node_modules/**','playwright-report/**','test-results/**','**/.wrangler/**'] }, ...tseslint.configs.recommended]
