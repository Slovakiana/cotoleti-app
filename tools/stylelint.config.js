// Stylelint: chyby v CSS (duplicitné vlastnosti, neplatné hodnoty). Počet !important stráži tests/css_budget.test.mjs.
export default {extends: ["stylelint-config-recommended"], rules: {"no-descending-specificity": null, "no-duplicate-selectors": null}};
