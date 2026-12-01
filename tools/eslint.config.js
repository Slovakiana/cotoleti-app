// ESLint: hľadá chyby a funkcie, ktoré staršie Safari nepozná (eslint-plugin-compat + browserslist v package.json).
// Appka má klasické skripty so spoločnými globálnymi menami, preto no-undef a no-unused-vars nekontrolujeme.
import js from "@eslint/js";
import compat from "eslint-plugin-compat";
import globals from "globals";
// spúšťa sa z koreňa repozitára: eslint -c tools/eslint.config.js (cesty sú od koreňa)
export default [
  {...js.configs.recommended},
  {...compat.configs["flat/recommended"]},
  {
    files: ["**/*.js"],
    languageOptions: {ecmaVersion: 2023, sourceType: "script", globals: {...globals.browser, ...globals.serviceworker}},
    // cieľové prehliadače (rovnaké ako browserslist v tools/package.json)
    settings: {browsers: ["iOS >= 15", "Safari >= 15", "Chrome >= 100", "Firefox >= 115", "Samsung >= 18"], polyfills: ["Object.hasOwn"]},
    rules: {"no-undef": "off", "no-unused-vars": "off", "no-empty": ["warn", {allowEmptyCatch: true}], "no-redeclare": "off", "no-inner-declarations": "off"}
  },
  {ignores: ["tools/**", "lib/**", "node_modules/**"]},
  {files: ["server/worker.js"], languageOptions: {sourceType: "module", globals: {...globals.worker}}}
];
