import js from "@eslint/js"
import tsPlugin from "@typescript-eslint/eslint-plugin"
import tsParser from "@typescript-eslint/parser"

/** @type {import("eslint").Linter.Config[]} */
const nextConfig = [
  // Ignore generated/build outputs (Next.js, Turbo, coverage, dist).
  // Greift workspace-weit in jedem Konsument-Repo (apps/web).
  {
    ignores: [".next/**", "dist/**", "**/.turbo/**", "**/coverage/**", "next-env.d.ts"],
  },
  js.configs.recommended,
  {
    plugins: {
      "@typescript-eslint": tsPlugin,
    },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
]

export default nextConfig
