# Hue jelenetkönyvtár (Node-RED)

Állapot: 2026-11-28, a Hue Bridge második kiolvasása után (Office-jelenetek bővítése).

| Fájl | Mire való |
|---|---|
| `hue_scenes.js` | Kész Node-RED function node: jelenetadatok + `pickColor()` |
| `hue_scenes.json` | Ugyanaz az adat kód nélkül, más eszközökhöz |

## Tartalom

- 149 jelenet: 142 a Hue Scene Gallery-ből, 7 saját (Chill, Milky way, Sunsine raggy, New scene ×2, New scene1, Malibu pink).
- 85 jelenet a saját Hue Bridge-ről kiolvasott pontos értékekkel (`source: "hue_bridge"`): lámpánkénti fényerő és a Hue saját színhőmérséklet-tartaléka a csak fehér lámpákhoz (`ct_fallback`).
- A többi a Hypfer/hass-scene_presets mért xy értékeiből (Apache-2.0) származik (`source: "hue_gallery"`).
- Lámpánként xy, hs, rgb (fehér jeleneteknél `color_temp_kelvin` is), mind ugyanabból az xy-ból számolva a Home Assistant képleteivel. HA-hívásba mindig csak egy színformátum megy ki, ezt a `pickColor()` választja a lámpa `supported_color_modes` értéke alapján.
- A korábbi jelenetnevek (pl. `BabysBreat`, `MalibuPink`, `cool bright`) aliasként továbbra is működnek.

## Használat

Bemenet: `msg.scene` (név, id vagy régi név), `msg.entities` (light entity_id-k tömbje), opcionálisan `msg.brightness` (0–255) és `msg.transition` (mp).
Kimenet: lámpánként egy üzenet az Action node-nak, `msg.payload = { action: "light.turn_on", target, data }`.

## Frissítés

A generáló szkriptek, a nyers Bridge-adatok és a Bridge API-kulcsa nincsenek a repóban, csak helyben: `C:\ClaudeCode\HA Jarvis\hue-bridge\`. Ott: Bridge újraolvasása, `python gen.py`, `node test.js`, majd az új fájlok ide másolása.

A fájl feltöltése nem Node-RED deploy; az élő flow-ba másolás külön lépés.
