import react from "eslint-plugin-react";
import js from "@eslint/js";
export default [
  {
    files: ["**/*.{js,jsx}"],
    plugins: { react },
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: Object.fromEntries(
        "location localStorage sessionStorage navigator window Image URL URLSearchParams Blob XMLSerializer crypto requestAnimationFrame console process confirm FileReader document FormData Buffer fetch"
          .split(" ")
          .map((k) => [k, "readonly"]),
      ),
    },
    rules: {
      ...js.configs.recommended.rules,
      "react/jsx-uses-vars": "error",
      "react/jsx-uses-react": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^next$" }],
    },
  },
];
