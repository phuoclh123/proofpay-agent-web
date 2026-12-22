# Manifest & Network Validator

Structural checks only (6 checks). Passing does NOT prove full spec conformance, agent execution, or peer interoperability.

Use in browser: paste manifest URL in ProofPay validator. Use in code:

```js
import {validateManifest, validateNetwork, checkerReport} from './runtime.js';
const manifest = await (await fetch(url)).json();
const network = await (await fetch(new URL(manifest.networks[0].hocon, url))).json();
console.log(validateManifest(manifest), validateNetwork(network), checkerReport(manifest, network));
```

Examples: valid `agent-manifest.json`; invalid duplicate agent/missing ref covered in `tests/test_runtime.mjs`. License: MIT, see `LICENSE`.
