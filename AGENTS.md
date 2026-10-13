# Jarvis Home Assistant

Private source repository for the office voice integration. Read README.md before changes.

- Run `python run_tests.py` after behavior changes; tests are offline and synthetic.
- Never commit tokens, API keys, secrets.yaml, .env, .storage, backups or actual measurement/conversation logs.
- Device IDs and entity IDs in policy.py and energy.py are deliberate installation bindings, not credentials. Do not generalize or silently replace them.
- Default to read-only Home Assistant operations. Before any live file change, service call, reload or restart, describe the exact action and obtain explicit user approval in the current conversation. Existing explicit approval for the same action remains valid.
- Verify live actions through fresh state/endpoint reads. Installed code is active only after confirmed load; verify version and restart requirement for updates.
- Consumption requests must never dispatch lighting actions. Keep the per-request guard and source identity checks.
- Do not edit .storage or expose/alter Node-RED credentials. This repository contains no Home Assistant credentials.
- Verify compatibility before changing Home Assistant Core: the chat-log adapter targets Core 2026.10.1 internals.
