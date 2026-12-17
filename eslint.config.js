import react from "eslint-plugin-react";
import js from "@eslint/js";
export default [
  {
    files: ["**/*.{js,jsx}"],
    plugins: { react },
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: Object.fromEntries(
        "location console process confirm FileReader document FormData Buffer fetch"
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
