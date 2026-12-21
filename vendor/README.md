# Vendor files

Files from other projects. They are copied here, with no changes, because the site has no build step.

## three.js

| | |
|---|---|
| Version | 0.188.0 (r188), released 2026-12-21 |
| Source | https://registry.npmjs.org/three/-/three-0.188.0.tgz |
| Files | `build/three.module.js`, `build/three.core.js` and `LICENSE` from that package, in `vendor/three/` |
| License | MIT |

The build is two files. `three.module.js` imports `./three.core.js`, so the two must stay in the same folder. Import only `three.module.js`.

The package has no minified build. The two files are 2.2 MB together, and 0.43 MB after gzip.

SHA-256:

```
39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d  three.module.js
d1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7  three.core.js
```

To update: download the package of the new version from the npm registry, copy the same three files, and change this table.
