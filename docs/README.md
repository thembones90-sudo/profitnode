# Project notes

Historical implementation reports and handoffs live here. The tracked root backups were removed after verifying that the current `index.html` and `pn_scripts.js` are present; their earlier versions remain in Git history.

`runtime_manifest_exclusions.json` is the authoritative inventory of dormant and retired JavaScript modules, with a reason for each. `pn_scripts.js` is the production runtime list. Do not load an excluded module without updating the manifest classification and tests.