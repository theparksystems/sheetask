# PARKS Vault

Status: beta, no version stamped in the source. Syntax and local server smoke checked Dec 16, 2026. Not retested against real Ollama in that check.

Chat with your own files. Local only. Retrieval is keyword based, no embedding model, no database to install. Answers cite passages, and source passages are shown so you can check the work.

## Requirements
Node.js. Ollama optional but recommended. No packages.

## Run
```text
node vault/vault.js
```
Browser opens at http://127.0.0.1:8769 (VAULT_PORT changes it, OLLAMA_HOST moves Ollama). Add a .txt, .md, .csv, .json, .log, or .html file, or paste text. Documents are stored in data/vault.json next to vault.js. Delete that file to wipe the vault. Small models answer best with focused documents. The sources are the ground truth.

MIT. See ../LICENSE.
