# Jarvis Phase 1 inventory

Ez külön adminisztratív auditgyűjtő. Nem része a négy L0 capability-t kínáló Jarvis runtime MCP-nek. Nem telepít semmit Home Assistantba, és nem tartalmaz service, reload vagy deploy műveletet.

## Futtatás

Node.js 22 vagy újabb, beépített WebSocket támogatással; `pnpm install --ignore-scripts`. A yaml csomag pontos verziója és integritása a lockfile-ban rögzített.

```powershell
node inventory.mjs --env=C:/ClaudeCode/HomeAssistant/.codex/ha.env --url=http://192.168.1.212:8123 --config-root=C:/ClaudeCode/HomeAssistant --node-red-url=http://192.168.1.212:1880 --output=C:/ClaudeCode/JARVIS_AIOS/exports/private/ZOLI_HOME/UNIQUE_RUN
node --test inventory.test.mjs
```

A cél ZOLI_HOME rögzített helyi címe. Az output minden futásnál új mappa; a meglévő fájlt nem írja felül. A token értéke nem argumentum és nem kimenet. Ez a parancs csak a gyűjtő dokumentált használata; új credential vagy másik otthon hozzáférését nem hozza létre.

## Lefedettség és korlátok

- Élő device/entity/area/floor/label/config-entry registry, states és komponensek.
- Config include és packages feldolgozás; automatizálás/script/scene/helper metaadat és kapcsolati jelöltek.
- Node-RED GET /flows v2, hitelesítőadat átadása nélkül. 401/403 esetén blocked; nem módosítjuk az add-on hitelesítését. Meglévő, titokmentes flow-export is használható `--flow-file=relative/path.json` opcióval, a config-rooton belül.
- Supervisor/OS/add-on/backup/host előre rögzített GET-proxy; metaadat, nem konfiguráció vagy backup letöltés.
- Definíciók és élő állapot egyezése, blueprint expansion, UI helper konfiguráció és voice pipeline még részleges/blokkolt. A jelentés ezt kifejezetten feltünteti.
- Flow node gráf és statikus céljelöltek megmaradnak; function forráskód, credential, HTTP header és env érték nem kerül a lemezre. Statikus jelöltek felülvizsgálandók, nem bizonyított vezérlési kapcsolatok.
- A fő konfiguráció/include index hash-eket és dátumokat tartalmaz, teljes YAML-t nem másol. Secrets és .storage nem olvasható. Személy-, kamera-, tracker- és naptárállapotok kihagyva.

A kimenet PRIVATE, nem felhős AI-input vagy publikálásra kész sanitized export. Kézi felülvizsgálat nélkül nem commitolható. A schema_version 1, a manifest fájlonként hash-t és időpontot tartalmaz. Az unavailable/unknown nem igazolt fizikai hiba; a HA rekorddátum nem garantált telemetriafrissesség.
