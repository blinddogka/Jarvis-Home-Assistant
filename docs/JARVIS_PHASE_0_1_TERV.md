# Jarvis AI OS – Phase 0 + Phase 1 jóváhagyási csomag

- Dátum: 2026-10-06, Europe/Budapest.
- Tulajdonos és jóváhagyó: Zoltán.
- Állapot: JAVASLAT – a struktúra, a migráció és a gyűjtő megvalósítása nincs jóváhagyva.
- Kanonikus meglévő projekt: `C:\ClaudeCode\JARVIS_AIOS`.
- E dokumentum helye: HomeAssistant munkamappa, felülvizsgálati példány. Nem új Jarvis-projekt.
- Hatókör: forrásáttekintés, besorolási terv, felmérési módszertan, exportspecifikáció, biztonsági és elfogadási feltételek. Nincs telepítés, konfigurációírás, deploy vagy eszközvezérlés.

## 1. Vezetői döntési javaslat

A meglévő Jarvis 2.0 architektúra és Control Contract maradjon a közös alap. A jelenlegi könyvtárakat megtartva adjunk hozzá külön otthonpéldányokat és interfészleírásokat. A ZOLI_HOME lesz a pilot; ROBI_HOME külön, még nem auditált környezet. Az ATOM Echo dokumentum egy Robi számára készült hanginterfész-terv, amelyből az általános modul és az otthonhoz kötött paraméterek külön kezelendők.

Előbb egységesítsük a források környezetét és bizonyítottságát, majd készítsünk reprodukálható, helyi, csak olvasási leltárt. Az auditgyűjtő külön adminisztratív eszköz legyen: ne váljon a Jarvis beszélgetési runtime általános hozzáférésévé. A leltár nem ad vezérlési engedélyt.

## 2. Ténylegesen áttekintett alapok és eltérések

| Forrás | Megállapítás | Státusz |
|---|---|---|
| JARVIS_AIOS/AGENTS.md | Zoli pilotja és Robi későbbi rendszere elkülönítendő; determinisztikus működés, natív HA elsőbbsége, jóváhagyás | Helyi forrás, most olvasva |
| README.md, PROJECT_STATUS.md, SOURCE_REGISTER.md, INFORMATION_GAPS.md | Bootstrap és 2026. júliusi audit már létezik; README még audit előtti állapotot ír | Dokumentációs eltérés |
| docs/architecture és ADR-001–005 indexe; Control Contract; ADR-005 | HA a fizikai állapot forrása; szemantikus, szűk képességek; alapműködés AI nélkül | Meglévő architektúraalap |
| 07_TOOLS/jarvis/README.md, 11_CHANGELOG/CHANGELOG.md | Négy zárt L0 olvasó capability és helyi MCP; 2026. augusztusi történeti ellenőrzés | Jelenlegi működését most nem teszteltük |
| 07_TOOLS/inventory/ha_readonly_ws_audit.mjs | Registry, states, config-entry és Supervisor olvasás; összefoglaló; speciális Jupyter-log lekérdezés is szerepel | Újrafelhasználási jelölt, nem futtatva |
| .agents/skills/jarvis-aios-builder/SKILL.md | Régi fázisszámozás és Robi-központú leírás; a pilotot pontosító AGENTS.md frissebb | Konszolidálandó |
| ATOM Echo csatolmány, v1.0, 2026-10-06 | Cloud STT/TTS + Jev, egy szoba/egy lámpa; A kész agent, B saját router csak mérés után; prototípus | Teljes dokumentum áttekintve; nem telepítési utasítás ebben a munkában |
| QBass projektterv, architektúra, biztonság, sanitized baseline | Használható üzemeltetési minták, de más környezethez rendelt történeti adatok | Nem ZOLI_HOME tényforrás |
| HomeAssistant/docs HCL és SceneMaster leírások | Már létező világítási motorok, közvetlen MQTT- és HA-vezérlés, kézi override és szobai logika | Lokális dokumentáció; élő flow-egyezés nem igazolt |
| HomeAssistant konfigurációfájlok metaadatai és include-sorai | automations/scripts/scenes, sensors/templates, packages és themes include-ok; helyi fájlok eltérő dátumúak | Fájl jelenléte igazolt; élő telepítéssel egyezés nem |
| Élő readonly MCP konfigurációösszefoglaló | Core 2026.9.4; RUNNING; nem safe/recovery mód; hu; AT; Europe/Vienna | 2026-10-06-i közvetlen read |
| Git állapot, csak az adott parancsra megadott safe.directory mellett | main ágon még nincs commit, a projektanyagok untracked státuszúak | Ellenőrzött; Git-beállítást nem módosítottunk |

A júliusi 879 device / 6037 registry entity / 13 area számok történeti referenciaadatok, nem mai leltár. A régi projektstátusz júliusi fejléc alatt augusztusi eredményeket is tartalmaz; dokumentumszintű és mérésenkénti dátumot külön kell rögzíteni.

A Dell modelljét az ATOM dokumentum 3050/i3-ként nevezi meg, a régi audit még ismeretlen modellként kezeli. Ez dokumentumbeli állítás, nem most ellenőrzött hardveradat. A futó HA Europe/Vienna beállítását nem változtatjuk meg a beszélgetés Europe/Budapest időzónája miatt.

## 3. Fázisok és döntési kapuk

A mostani elnevezés eltér a régi builder skill 0–8 fázisaitól. A régi fázisokat történeti állapotként megtartjuk.

| Új munkaszakasz | Kimenet | Továbblépés |
|---|---|---|
| Phase 0 – konszolidáció előkészítése | Forrásjegyzék, ellentmondások, besorolás, célstruktúra | G0: Zoli elfogadja a struktúrát és a felmérési tervet |
| Phase 1 – jóváhagyott felmérés | Biztonságos gyűjtő, friss inventory, kapcsolati modell, coverage és magyar jelentés | G1: Zoli elfogadja a tényleges auditot |
| Későbbi képesség-/hangpilot | Konkrét szoba és képesség műszaki terve | G2: külön implementációs engedély és minden élő művelet pontos jóváhagyása |

Ez a csomag Phase 0 és Phase 1 előkészítése. A teljes audit és a gyűjtő implementációja még nem készült el.

## 4. Egységes projektstruktúra – minimális migráció

A gyökér neve JARVIS_AIOS marad. Nem számozzuk át a már hivatkozott könyvtárakat és nem hozunk létre második architektúraforrást.

```text
JARVIS_AIOS/
  00_PROJECT/                PROJECT_MASTER, roadmap, döntési kapuk, státusz
  01_DISCOVERY/              közös auditmódszertan, forrás- és migrációs jegyzék
  02_SYSTEM_INVENTORY/       átmeneti régi leltár; később index az instances felé
  03_KNOWLEDGE_BASE/         közös tudás és otthonpéldányokra mutató index
  04_POLICIES/               közös security/privacy/approval/control szabályok
  05_AUTOMATIONS/            későbbi közös sablonok és javaslatok
  06_NODE_RED/               közös auditstandardok; példányadat külön
  07_TOOLS/                  auditgyűjtő és zárt Jarvis adapter külön
  08_RUNBOOKS/               üzemeltetés, visszaállítás
  09_TESTS/                  közös elfogadási és biztonsági feltételek
  10_REPORTS/                közös index; régi jelentések megőrizve
  11_CHANGELOG/              elfogadott módosítások
  12_INSTANCES/
    ZOLI_HOME/
      ENVIRONMENT.md
      audit/                 scope, source map, coverage, megerősítések
      inventory/             strukturált, privát helyi leltár
      knowledge/             ROOMS, MODES, SENSORS, NETWORK, CRITICAL_SYSTEMS
      reports/               GAPS, OPPORTUNITIES, OWNERSHIP, auditösszefoglaló
      mappings/              későbbi célkötések, még nem engedélyezett capability-k
    ROBI_HOME/               státusz és felmérési keret; nincs Zoli-adat
  13_INTERFACES/
    voice/ATOM_ECHO.md        közös modul, A/B döntési kapu, tesztkövetelmények
    mobile/ dashboard/ telegram/  csak dokumentált igény esetén
  docs/architecture/         a meglévő Jarvis 2.0 és ADR-ek hiteles közös helye
```

Az inventory/informatív riport nem automatikusan Gitbe kerülő adat. Külön private és sanitized tartalom, ellenőrzött publikálási lépéssel szükséges. Nyers export a projekten kívüli védett helyi tárolóba kerüljön; helyét és ACL-jét G0 után választjuk ki. A .gitignore önmagában nem hozzáférés-védelem.

## 5. Anyagbesorolási és migrációs terv

A mellékelt JARVIS_FORRAS_BESOROLAS.csv minden megtalált Jarvis Markdown-, auditkód- és tesztfájlra tartalmaz javasolt osztályt és célterületet. Ez tervezési jegyzék; a fájlok nem lettek áthelyezve. A könyvtár alapján adott javaslat tartalmi ellenőrzése a migráció során kötelező.

| Meglévő anyag | Javasolt kezelés |
|---|---|
| 00_PROJECT és gyökér README | Megtartás, egységes PROJECT_MASTER és dátumok; stale állítások kijavítása később |
| docs/architecture és ADR-ek | Megtartás, közös core; linkelés, nem lemásolás |
| 04_POLICIES, 08_RUNBOOKS | Megtartás, példányfüggő célok és régi forrásállítások szétválasztása |
| 02_SYSTEM_INVENTORY, pilotjelentések, L0 allowlist-javaslat | ZOLI_HOME történeti audit; eredeti dátum, azonosító és forrás megőrzése |
| ROBI_HOME_CONTEXT.md | Vegyes tartalom: Zoli pilotrésze ZOLI_HOME; Robi csak INFORMATION REQUIRED; közös elkülönítési elv core |
| 03_KNOWLEDGE_BASE/SYSTEM_ARCHITECTURE és CRITICAL_SYSTEMS | Közös elvek és pilotkonkrétumok tartalmi szétbontása |
| 07_TOOLS/jarvis | Közös zárt mechanizmus; rögzített pilotcélok később példányhoz kötendők, változatlan engedélyhatárral |
| 07_TOOLS/inventory auditsegédek | Új gyűjtő alapjai; timeout, kimeneti szűrés, verzió- és coveragekezelés felülvizsgálata |
| HomeAssistant HCL/SceneMaster és helperdokumentumok | ZOLI_HOME automatizálási tudás, helyi/élő egyezés ellenőrzésével |
| ATOM Echo Library csatolmány | Eredeti v1.0 változat megőrzése; közös voice-kivonat és ROBI_HOME telepítési feladatok; kulcs/konkrét entity nem másolható |
| QBass minták és júliusi jelentések | Referencia; Robi/QBass történeti eredmények nem importálhatók aktuális ROBI_HOME auditként |
| .codex, ha.env, credentials, .storage, backups | Nem migráljuk, nem másoljuk az új dokumentációhoz; csak hozzáférési forrásreferencia |
| Régi, felülírt terv | Archiválható dátummal és superseded_by hivatkozással, törlés nélkül |

Migráció sorrendje: forrásjegyzék és hash → környezet/cél kijelölése → ellentmondásfeloldás → pontos fájldiff → jóváhagyás → linkfrissítés → belső link- és titokellenőrzés → changelog. A migráció nem írhatja felül a ma untracked anyagokat; első commit előtt külön titok- és tartalomellenőrzés szükséges. Most commit nem történt.

## 6. ATOM Echo összeillesztése a Jarvis 2.0-val

A v1.0 célja egy szoba/egy lámpa, magyar cloud hangfeldolgozás és Jev. Ezek modulhoz kötött javaslatok; nem teszik a Jevet vagy a Cloudot az egész Jarvis kötelező technológiájává. A dokumentumban leírt felhős feldolgozás elfogadása nem bizonyítja ZOLI_HOME összes adatának felhős továbbításához adott hozzájárulást.

A kész HA-Jev agent A útját csak a közös Control Contractnak megfelelő jogosultsághatárral lehet később engedélyezni. Assist exposure és confidence-küszöb önmagában nem igazolja a teljes policy érvényesítését. Az A út integrációs kapuja: igazolt célkötés, tiltások, kérésforrás, elő-/utófeltételek és timeout. Ha ezt nem biztosítja, dry-run értékelés vagy a B router szükséges; most egyik sem épül meg.

Az „itt” forráseszközből feloldott szoba; a szoba nem felhasználóazonosság. A dimmelési javaslatok (60%, ±20 százalékpont, 10–90%) nem Zoli komfortbeállításai. A 30 szöveges / 20 hangteszt és a medián ≤2 s, P95 ≤3 s a későbbi voice pilot saját célja, nem a Phase 1 inventory elfogadási kritériuma.

ZOLI_HOME esetén a hangból kért világításnak figyelembe kell vennie a HCL és SceneMaster már meglévő override-, jelenet- és visszaállási logikáját. Közvetlen light.turn_on helyett később ellenőrzött szemantikus műveletet választunk, ha az audit ezt indokolja. Alexa kizárása a Robi voice tervére vonatkozik; Zoli meglévő Alexa-adatainak eltávolítására nem ad engedélyt.

## 7. ZOLI_HOME felmérési módszertan

1. **Azonosítás:** instance_id, ellenőrzött végpont, telepítési típus, verziók, helyi fájlok eredete és frissessége. A cím privát mappingben marad.
2. **Források összevetése:** élő API, helyi registry/configuration, történeti audit és tulajdonosi közlés külön bizonyítottsággal.
3. **Automatikus gyűjtés:** registry és állapotok; integrációs metaadatok; definíciók; helpers; Node-RED; infrastruktúra.
4. **Normalizálás:** egyedi instance-hoz kötött azonosítók, kapcsolatok, szobaöröklés, source/timestamp/version.
5. **Működési térkép:** trigger → condition → action → target; script/scene/blueprint/includes; Node-RED és MQTT összekötések.
6. **Tulajdonosi térkép:** melyik motor vezérelheti az adott célt; prioritás, kézi override, AI-hiba és újraindítás viselkedése.
7. **Kockázatok:** valóban használt unavailable vs. alvó/történeti/letiltott/teszt eszköz; kritikus rendszerek; hiányzó hivatkozások.
8. **Rövid megerősítés:** csak az API-ból nem tudható tételek: fizikai létezés, használat, komfort, elavult eszköz, biztonsági jelentőség.
9. **Eredmény:** coverage, magyar auditjelentés, priorizált hibák és legfeljebb három következő képességjelölt; végrehajtás nélkül.

Egy pillanatkép nem bizonyít tartós hibát. Ha indokolt, két további, szűkített minta készülhet például 5 és 30 perc múlva, külön gyűjtési idővel. Alvó eszköznél last_updated/last_changed nem feltétlen fizikai telemetriafrissesség; ezt nem keverjük össze a retrieved_at mezővel.

## 8. Export/inventory megoldás specifikációja

### 8.1 Kialakítás

Javaslat: a meglévő Node.js auditsegédre épülő, alkalomszerűen helyben futó CLI-gyűjtő. Nincs új HA-integráció, add-on vagy folyamatos szerver az inventory kedvéért. A laptop nem állandó szolgáltatási host. A gyűjtő forráskódja csak G0 után készülhet el; a régi segédet most nem futtattuk.

A gyűjtő fázisai: preflight → rögzített olvasó adapterek → memóriaoldali minimalizálás → normalizálás → relationships → coverage → private/sanitized kimenet → manifest. Forrásonként hiba esetén folytatható a többi olvasás, de a teljes futás nem jelölhető teljesnek.

### 8.2 Adatkör és gyűjtési út

| Adatkör | Elsődleges olvasás | Kiegészítés / korlát |
|---|---|---|
| Devices | WS config/device_registry/list | area, config_entries, via_device, gyártó/modell, disabled; hálózati azonosító alapból kihagyva |
| Entities | WS config/entity_registry/list és get_states | Letiltott registrybejegyzések is; registry nélküli runtime entitások is; szűkített attribútumok |
| Areas | WS config/area_registry/list | Floors/labels list opcionális; device-area öröklést explicit jelölni |
| Integrations | WS config_entries/get + REST /api/components | YAML és custom_components manifest; config entry nem egyenlő integrációdomainnel; titkos data/options nincs |
| Automations | Runtime és registry lista + YAML/include/packages/blueprints definíció | Állapot önmagában nem trigger/condition/action leírás; nem támogatott exportút részleges státusz |
| Scripts és scenes | Runtime + registry + scripts/scenes/include/packages definíció | UI és YAML források egyeztetése; blueprint/template kapcsolat |
| Helpers | Registry + runtime + jóváhagyott domain-specifikus konfigurációforrás | input_*, timer, counter, schedule, group, template és integrációval létrehozott helpers; nem csak névprefix |
| Node-RED | Már elérhető Admin API GET /flows, lehetőleg v2 | flows.read jog; külön hitelesítés; rev, tab/subflow/config node/env/wires; credential fájl kizárva |
| Releváns config | configuration.yaml és engedélyezett include-gráf | !include, dir list/merge/named, packages, blueprints; YAML tag biztonságos parse, nem végrehajtás |
| ESPHome/MQTT/Zigbee2MQTT | Integrációs/device metaadat, engedélyezett configszármazék | Titkos kulcs/network_key/password kizárva; MQTT publish nincs |
| Supervisor/OS/add-ons | Meglévő hozzáférésen rögzített GET információk | Telepítési mód/jogosultság függő; az add-on options nem rutin export |
| Health/backup/updates | Csak állapot és metaadat | Backup tartalom/DB/logdump nem kell; verzió és restart jelzések külön, ismeretlen állapot jelölve |
| Voice/exposure | Jóváhagyott pipeline és exposure metaadat | Agent, nyelv, forrás area; kulcsok és hanganyag nélkül |

A registry parancsok a 2026.9.4 forrásban ellenőrizve vannak, de az itteni teljes registry-lekérdezést most nem hajtottuk végre. UI-konfigurációs belső végpontot csak az adott verzió forrásában ellenőrzött séma után vehetünk fel az engedélylistára.

REST GET /api/config, /api/states, /api/services és /api/components hasznos olvasó források, de nem exportálják önmagukban a teljes eszközregistryt és működési definíciókat. A WebSocket kapcsolat hitelesített /api/websocket; minden üzenet típusát zárt engedélylista korlátozza. [REST dokumentáció](https://developers.home-assistant.io/docs/api/rest/), [WebSocket dokumentáció](https://developers.home-assistant.io/docs/api/websocket/).

A YAML feldolgozásnak követnie kell az include-változatokat és packages struktúrát; include-ciklus, tiltott útvonal vagy nem olvasható rész esetén nem találunk ki konfigurációt. [HA konfigurációfelosztás](https://www.home-assistant.io/docs/configuration/splitting_configuration/).

A Node-RED GET /flows flows.read jogosultságot használ; v2 esetén rev és flows érkezik. A flow JSON function/HTTP/env mezői kézzel beágyazott titkot is tartalmazhatnak, ezért nem tekinthetők eleve tisztának. [Node-RED API](https://nodered.org/docs/api/admin/methods/get/flows/).

### 8.3 Automatikus kapcsolatok

- entity → device → area; entity közvetlen area-ja felülírja a device area-ját; feloldatlan area null, nem névből kitalált tény.
- entity → config_entry → integration; device több config entryhez is tartozhat.
- automation/script/scene → entity/device/area/label target; nested choose/repeat/parallel és script-hívás kapcsolatok.
- Node-RED node → tab/subflow/config node → HA/MQTT target; link node, subflow instance és env paraméterek követése.
- MQTT közvetlen vezérlés → Z2M eszköz → HA device, ha igazolt mapping létezik; különben unresolved.
- Function/Jinja/dinamikus service vagy target: statikus elemzés, confidence és unresolved ok; soha nem futtatjuk az exportált kódot.

Az OWNERSHIP jelentésben szerepeljen minden több vezérlő által érintett cél, különösen HCL, SceneMaster, HA automations, adaptive integrációk és későbbi voice. A közös hivatkozás csak ütközésjelölt, nem bizonyított hibás párhuzamos működés.

### 8.4 Kimeneti szerződés

Minden rekord: schema_version, instance_id, run_id, source_ref, collected_at UTC, source_timestamp ha ismert, HA_version, evidence_status, redaction_version. Fájlalapú forrásnál relatív path, módosítási idő és SHA-256; a hash önmagában nem bizonyít élő egyezést.

Kimenetek: manifest.json, devices.json, entities.json, areas.json, integrations.json, automations.json, scripts.json, helpers.json, scenes.json, node_red.json, relationships.json, coverage.json, config_index.json és AUDIT_REPORT.md. CSV csak kényelmi nézet; JSON a strukturált alap.

Minden coverage-tétel: full/partial/not_applicable/blocked; expected_count ha megállapítható, observed_count, denominator_source, hiány, ok és next_action. Tiltott vagy sikertelen forrást nem jelentünk üresnek. Egymástól eltérő időpontú adatok közötti összevetést snapshot drift jelöli.

A manifest tartalmazza a kezdő/záró időt, verziókat, adapterenkénti státuszt, forrás- és kimenethasheket, redakciós darabszámot és a teljességet. Titkot tartalmazó nyers válasz automatikus lemezre írása tilos. Minimális private leltár alapértelmezett; nyers, titokmentes forrás megtartása külön, jóváhagyott opció.

### 8.5 Határok és hibakezelés

Tervezett alap: kérésenként 15 s timeout, adapterenként legfeljebb egy olvasási retry, mérsékelt párhuzamosság (legfeljebb 2), nagy válaszra méretlimit és külön részleges státusz. 401/403 esetén nincs jogosultságnövelés, tokenlétrehozás vagy új belépési út. Az alap inventory nem kér személyes historyt vagy naplókat.

Fájlolvasáskor csak rögzített forrásgyökér és engedélyezett fájlok; symlink/junction/include nem léphet ki belőle. .storage egészét nem másoljuk. Egy helperhez vagy pipeline-hoz szükséges tárolófájl csak név szerint, külön indoklással és mezőszűréssel olvasható. .storage/auth*, core.config_entries titkos részei, secrets.yaml, ha.env értékei, Node-RED credentials, coordinator backup és DB tilos inventorykimenet.

## 9. Security/privacy döntések

1. A gyűjtő kizárólag olvasási API-műveleteket végez. Service, reload, deploy, update, add-on művelet, token/user kezelés nincs benne.
2. A használt token joga lehet szélesebb az olvasó kliensnél. Ezt a zárt kliens/proxy határ kezeli; nem állítjuk, hogy a bearer token read-only. Új jogosultságot most nem hozunk létre.
3. Runtime és admin audit külön: a tömeges export nem kerül a négy L0 Jarvis capability mellé általános beszélgetési eszközként.
4. A helyi HTTP hitelesítetlen hálózaton nem biztonságos tokenátvitel. A jelenlegi hozzáférés csak az engedélyezett helyi környezetben használható; nincs portnyitás vagy távoli elérés.
5. Inventory nem tartalmaz kameraképet, hangfelvételt, GPS/person állapotot, naptárszöveget, vendégnevet, MAC/IP/SSID-t vagy teljes MQTT payloadot alapértelmezés szerint.
6. Szabad szövegek/function node-ok/http header és URL query titokellenőrzése kötelező. Ismeretlen mező alapból nem publikálható; regex önmagában nem teljes védelem.
7. Nyers/mapping adatok helyben maradnak. A felhős AI felé csak külön engedélyezett, minimalizált részlet mehet; a lokális parser ne továbbítson automatikusan teljes flow-t vagy registryt.
8. Javasolt megőrzés: jóváhagyott nyers diagnosztika legfeljebb 7 nap; minimalizált privát snapshot legfeljebb 90 nap; elfogadott sanitized baseline verziózottan. Ez döntési javaslat, automatikus törlés most nincs.
9. A privát mappa ACL-je és titkosított háttértár ellenőrizendő. Git-kizárás és secret scan a védelem része, nem helyettesítője.
10. A Windows sandbox mostani javítása nem Home Assistant-jogosultság és nem engedély a telepítés módosítására.

## 10. Elfogadási feltételek

### G0 – struktúra és felmérési terv

- Egyetlen kanonikus Jarvis projekt és egyetlen közös architektúraforrás kijelölve.
- Minden forrás környezete known/unknown/mixed; mixed anyag migrációja előtt tartalmi szétválasztás szükséges.
- Régi dátumok és történeti mérési eredmények megőrzése; stale állítások javítási listája elfogadva.
- ZOLI_HOME és ROBI_HOME adatai/jogosultságai nem keverednek.
- Gyűjtési scope, olvasási engedélylista, privacy, tárolóhely és retention eldöntve.
- Az ATOM A út és Control Contract összeegyeztetése külön kapu; nincs engedély nélküli közvetlen vezérlés.
- Zoli kifejezetten elfogadja a struktúrát és a Phase 1 módszertant.

### G1 – elkészült Phase 1 audit, majd később mérendő

- Minden kért adatkör lefedettsége dokumentált, nincs csendben kihagyott adapter.
- Full státusz csak a megállapított forráshalmaz összes rekordjának egyeztetésekor; disabled entitások és registry nélküli runtime bejegyzések külön.
- Automations/scripts esetén definíció/runtime darabszám egyeztetés és include-gráf; hiba/duplikált ID/feloldatlan template jelentve.
- Node-RED export rev vagy hash és időpont mellett; aktív/tab/subflow/config node darabszám, unresolved és dinamikus célok jelentve; deploy nem történt.
- Entity/device/area/config-entry kapcsolatok integritása ellenőrizve; minden árvának indok vagy unresolved státusz.
- HCL/SceneMaster/MQTT/párhuzamos vezérlés térképe rendelkezésre áll; nem találunk ki motorprioritást.
- A kimenetben nulla ismert token/password/private key; strukturális allowlist és célzott szabad szöveges ellenőrzés kész.
- Két futás összevethető: változatlan statikus bemenetre azonos normalizált tartalomhash; állapot és timestamp természetes változása külön diff.
- Olvasási hibák/timeout/401/403/hiányzó forrás/rossz schema tesztelve; egyik sem eredményez teljesnek jelölt hamis leltárt.
- Tiltott request, fájlútvonal-escape és titokszivárgási próbák blokkolása igazolt; a tesztek száma későbbi implementációhoz arányosan igazodik.
- Magyar auditjelentés tartalmazza a tényeket, feltételezéseket, hiányokat, kritikus rendszereket és javaslatokat; Zoli jóváhagyta.

A full audit elfogadása nem teszi elfogadottá a rendszer hibáit és nem ad vezérlési jogot. Partial/blocked adat mellett a jelentés elfogadható őszinte részeredményként, de a hiányzó területre épülő képesség nem léphet implementációba.

## 11. Nyitott döntések és következő munkacsomag

| Tétel | Miért kell? | Hogyan oldjuk fel? |
|---|---|---|
| Struktúra: megtartott 00–11 + 12_INSTANCES + 13_INTERFACES | Hivatkozások és meglévő munka megőrzése | G0 jóváhagyás |
| Helyi fájlok eredete és élő egyezése | A config-másolat nem feltétlen aktuális | Metaadat/hash összevetés engedélyezett élő forrással |
| Node-RED aktuális GET-hozzáférés | Régi docs endpointot írnak, mai elérés nem ellenőrzött | Meglévő jogosultság vizsgálata, credential feltárása nélkül |
| Privát tároló, redakció, retention | Otthonadatok védelme | Zoli döntése az ajánlott értékekről |
| Helper és voice belső források | Verzió- és jogosultságfüggő export | Adapterenkénti sémavizsgálat és mezőlista |
| Fizikai rendszer és komfort | API-ból nem derül ki a tényleges használat | Audit után rövid, előre kitöltött megerősítési lista |

Javasolt következő egyetlen lépés: G0 jóváhagyása, amely után külön, reviewable diffként elkészülhet a dokumentációs konszolidáció és a csak olvasási gyűjtő. Új credentials vagy élő Home Assistant-beavatkozás szükségessége esetén a pontos művelet külön engedélyt igényel.

## 12. Munkamenet-zárás

- Elkészült: forrásáttekintés, meglévő projekt- és architektúraalap azonosítása, struktúra/migráció, audit/export specifikáció, security/privacy és G0/G1 kritériumok.
- Létrehozott fájlok: ez a terv és a JARVIS_FORRAS_BESOROLAS.csv a HomeAssistant/docs mappában.
- Ellenőrzések: helyi források, ATOM v1.0, Git állapot, config include/metaadat, egy élő readonly konfigurációösszefoglaló, hivatalos API és HA 2026.9.4 registry-forrás.
- Döntést igényel: G0 és a privát adatkezelési ajánlások. Implementáció és migráció nem történt.
- Hiányzó információ: friss teljes registry/definíció/Node-RED leltár, hardver, lokális/élő config egyezés, fizikai/komfort megerősítés.
- Következő javasolt lépés: a G0 csomag jóváhagyása.

### Technikai elsődleges források

- [HA 2026.9.4 entity registry](https://github.com/home-assistant/core/blob/2026.9.4/homeassistant/components/config/entity_registry.py)
- [HA 2026.9.4 device registry](https://github.com/home-assistant/core/blob/2026.9.4/homeassistant/components/config/device_registry.py)
- [HA 2026.9.4 area registry](https://github.com/home-assistant/core/blob/2026.9.4/homeassistant/components/config/area_registry.py)
- [HA 2026.9.4 config entries](https://github.com/home-assistant/core/blob/2026.9.4/homeassistant/components/config/config_entries.py)
