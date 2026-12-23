# PARKS Vault 1.02

Status: beta. Smoke checked Dec 16, 2026; 1.01 run end to end Dec 19, 2026 against a mock Ollama; 1.02 checked Dec 23, 2026 against a mock Ollama. Real Ollama still untested.

Chat with your own files. Local only. Retrieval is keyword based, no embedding model, no database to install. Answers cite passages, and source passages are shown so you can check the work.

## Requirements
Node.js. Ollama optional but recommended. No packages.

## Run
```text
node vault/vault.js
```
Browser opens at http://127.0.0.1:8769 (VAULT_PORT changes it, OLLAMA_HOST moves Ollama and accepts host:port or a full URL). Add a .txt, .md, .csv, .json, .log, or .html file, or paste text. Documents are stored in data/vault.json next to vault.js. Delete that file to wipe the vault. If that file is ever unreadable it is moved aside as vault.json.broken with a timestamp instead of being overwritten. Small models answer best with focused documents. The sources are the ground truth.

MIT. See ../LICENSE.
