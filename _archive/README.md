# Archive

Retired PROFITNODE scripts and styles, kept for history. Nothing here is loaded by the app,
listed in `pn_scripts.js`, or deployed (`.vercelignore` excludes this folder).

Several were removed from runtime because they were unsafe second sources of truth for money
(`shop_fund_*`, `ledger_shop_fund_journal_v1.js`, `mail_cod_shop_fund_v1.js`, `realized_profit_*`)
or one-off data migrations that must not replay (`cooler_canonical_inventory_fix_v1.js`,
`revenant_iii_for_sale_migration_v1.js`). Do not move them back into the root without review.
