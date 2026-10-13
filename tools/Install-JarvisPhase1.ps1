$ErrorActionPreference = 'Stop'
$root = 'C:\ClaudeCode\JARVIS_AIOS'
$stage = 'C:\ClaudeCode\HomeAssistant\tools\jarvis-phase1'
if ((Resolve-Path -LiteralPath $root).Path -ne $root) { throw 'Unexpected project root' }

function Save-NewDocument([string]$relative, [string]$content) {
    $target = Join-Path $root $relative
    $parent = Split-Path $target -Parent
    [void](New-Item -ItemType Directory -Path $parent -Force)
    if (Test-Path -LiteralPath $target) { throw "Existing file requires review: $relative" }
    [IO.File]::WriteAllText($target, $content, [Text.UTF8Encoding]::new($false))
}

$phaseDir = Join-Path $root '07_TOOLS\inventory\phase1'
[void](New-Item -ItemType Directory -Path $phaseDir -Force)
foreach ($name in @('inventory.mjs','inventory.test.mjs','README.md','package.json','pnpm-lock.yaml')) {
    $target = Join-Path $phaseDir $name
    if (Test-Path -LiteralPath $target) { throw "Existing implementation requires review: $name" }
    Copy-Item -LiteralPath (Join-Path $stage $name) -Destination $target
}
Save-NewDocument '00_PROJECT\PROJECT_MASTER.md' @'
# Jarvis AI OS – projektmaster

Dátum: 2026-10-06. Tulajdonos/jóváhagyó: Zoltán. Phase 0 struktúra és Phase 1 megvalósítás jóváhagyva a Codex-beszélgetésben. A tényleges audit elfogadása még függő.

A kanonikus projekt C:\ClaudeCode\JARVIS_AIOS. A [Jarvis 2.0 architektúra](../docs/architecture/00_ARCHITECTURE_INDEX.md) és az ADR-ek maradnak a közös alap. Az auditgyűjtő külön adminisztratív eszköz; a Jarvis runtime zárt L0 képességeit nem bővíti.

- [Phase 0–1 részletes terv](PHASE_0_1_APPROVED_PLAN.md)
- [Forrásbesorolás](../01_DISCOVERY/SOURCE_CLASSIFICATION_2026-10-06.csv)
- [ZOLI_HOME](../12_INSTANCES/ZOLI_HOME/ENVIRONMENT.md)
- [ROBI_HOME](../12_INSTANCES/ROBI_HOME/ENVIRONMENT.md)
- [ATOM Echo](../13_INTERFACES/voice/ATOM_ECHO.md)
- [Auditgyűjtő](../07_TOOLS/inventory/phase1/README.md)

A régi 00–11 könyvtárak és fájlok megmaradnak. A 02_SYSTEM_INVENTORY és a pilotjelentések történeti referencia: júliusi értékek nem aktuális tények. A teljes migráció tartalmi szétválasztást igényel, a jegyzékben mixed státuszú tételeket nem mozgatjuk automatikusan. E projektmaster felülírja a README elavult „audit még nem történt” státuszállítását.

G0: jóváhagyva. G1: audit lefedettségi jelentés és Zoli elfogadása szükséges. G2: hang/vezérlési implementáció külön engedélyhez kötött. Éles művelethez minden esetben pontos aktuális jóváhagyás kell.
'@
Copy-Item -LiteralPath 'C:\ClaudeCode\HomeAssistant\docs\JARVIS_PHASE_0_1_TERV.md' -Destination (Join-Path $root '00_PROJECT\PHASE_0_1_APPROVED_PLAN.md')
Copy-Item -LiteralPath 'C:\ClaudeCode\HomeAssistant\docs\JARVIS_FORRAS_BESOROLAS.csv' -Destination (Join-Path $root '01_DISCOVERY\SOURCE_CLASSIFICATION_2026-10-06.csv')
Save-NewDocument '12_INSTANCES\ZOLI_HOME\ENVIRONMENT.md' @'
# ZOLI_HOME

Tulajdonos: Zoltán. Instance: ZOLI_HOME. Ellenőrzés: 2026-10-06.

Élő readonly MCP: Core 2026.9.4, RUNNING, hu, AT, Europe/Vienna, safe/recovery mód kikapcsolva. OS/Supervisor/hardver ma még nem ebből a forrásból ellenőrzött. A júliusi projektleltár történeti baseline. A konfiguráció helyi forrása C:\ClaudeCode\HomeAssistant, élő egyezése nincs bizonyítva.

Titokforrás: meglévő helyi .codex/ha.env; értéke nem része ennek a projektnek. Node-RED add-on: a0d7b954_nodered. Credentials nem exportálható. A pilot HCL/SceneMaster motorokat használhat; az élő gráf és prioritás külön auditkérdés.

- [Audit scope](audit/SCOPE.md)
- [Aktuális leltárindex](inventory/README.md)
- [Ismerethiányok](reports/GAPS.md)
'@
Save-NewDocument '12_INSTANCES\ROBI_HOME\ENVIRONMENT.md' @'
# ROBI_HOME

STATUS: INFORMATION REQUIRED. Tulajdonos: Robi. Külön, még nem auditált környezet. ZOLI_HOME és QBass történeti adatai nem importálhatók ide ellenőrzött tényként.

Az ATOM Echo v1.0 Robi számára készült megvalósítási terv, nem igazolt telepítés. Hardver, HA-verzió, szobák, entity ID-k, elérési cím és jogosultságok nincs itt feltételezve. A gyűjtő erre a példányra jelenleg nem futtatható.
'@
Save-NewDocument '12_INSTANCES\ZOLI_HOME\audit\SCOPE.md' @'
# Phase 1 audit scope

G0 jóváhagyva 2026-10-06. Csak olvasás: device/entity/area/floor/label/config-entry registry, állapotok, szűk konfiguráció, komponensek, Supervisor GET metaadatok, engedélyezett helyi YAML include-gráf és meglévő Node-RED GET /flows.

Nincs service, deploy, MQTT publish, új credential, SSH, .storage teljes másolat, secrets, history/nyers napló, update vagy restart. A helyi fájl nem automatikusan élő igazság. Dinamikus target és function referenciák statikus jelöltek.

Módszertan és G1 feltételek: [elfogadott terv](../../../00_PROJECT/PHASE_0_1_APPROVED_PLAN.md). A private kimenet a projekten kívül is csak megfelelő ACL-lel tartható; az exports/private Gitből kizárt. Nyers titkos API-választ nem tárolunk.
'@
Save-NewDocument '12_INSTANCES\ZOLI_HOME\inventory\README.md' @'
# ZOLI_HOME inventory index

Gépileg gyűjtött private snapshotok: JARVIS_AIOS/exports/private/ZOLI_HOME/<run_id>.
Az exports/private tartalom nem commitolható és nem publikálásra kész sanitized adat.

Registry+runtime leltár, relationships, coverage, configuration index, Node-RED gráf és manifest külön JSON fájlokban. Az AUDIT_REPORT.md mutatja a teljességi korlátokat. Az élő állapothoz mindig új HA-read szükséges.
'@
Save-NewDocument '12_INSTANCES\ZOLI_HOME\reports\GAPS.md' @'
# ZOLI_HOME információhiányok

- Helyi YAML és az élő telepítés egyezése.
- UI helper és voice pipeline definíciók mezőszűrt exportja.
- Blueprintok feloldása és teljes automation/script definíció-runtime egyeztetés.
- HCL/SceneMaster és más motorok célonkénti tulajdonosa, kézi override és visszaállás.
- Alvó/történeti/teszt eszközök fizikai/használati megerősítése.
- Gazdagép modell/CPU/RAM és restore-próba.
- A friss private audit G1 szerinti tulajdonosi elfogadása.

Ezek nem automatikus javítási feladatok. Élő módosítás külön engedélyt igényel.
'@
foreach ($name in @('ROOMS','MODES','SENSORS','NETWORK','CRITICAL_SYSTEMS')) {
    Save-NewDocument "12_INSTANCES\ZOLI_HOME\knowledge\$name.md" "# $name`n`nSTATUS: AUDIT PENDING. Forrás: az új private inventory és a történeti Jarvis-leltár összevetése. Tulajdonos: Zoltán. Élő fizikai tényként csak dátumozott, igazolt adat használható.`n"
}
Save-NewDocument '12_INSTANCES\ZOLI_HOME\reports\OWNERSHIP.md' "# Vezérlési tulajdonosok`n`nSTATUS: REVIEW REQUIRED. HCL, SceneMaster, HA automations, MQTT és későbbi voice céljai összevetendők. Közös hivatkozás csak ütközésjelölt; nem bizonyított hiba.`n"
Save-NewDocument '12_INSTANCES\ZOLI_HOME\reports\OPPORTUNITIES.md' "# Képességjelöltek`n`nSTATUS: AUDIT PENDING. G1 után legfeljebb három, konkrét auditbizonyítékhoz kötött megfigyelési vagy komfortképesség javasolható. Nincs jóváhagyott új írási capability.`n"
Save-NewDocument '12_INSTANCES\ZOLI_HOME\mappings\README.md' "# Példányhoz kötött célmapping`n`nA meglévő L0 runtime célok változatlanok. Új entity/script/action target vagy jogosultság ezen struktúra létrehozásával nem keletkezett.`n"
Save-NewDocument '13_INTERFACES\voice\ATOM_ECHO.md' @'
# ATOM Echo – közös interfészmodul

Forrás: Jarvis_ATOM_Echo_megvalositasi_es_atadasi_dokumentum.md, v1.0, 2026-10-06. A Library eredeti példánya változatlan. A dokumentum Robi terve, nem igazolt telepítés.

Klasszikus ATOM Echo → helyi wake word → cloud magyar STT → kész HA/Jev agent vagy mért szükség esetén router → Jarvis policy és engedélyezett cél → HA script/intent → utóellenőrzés → cloud TTS. Induló hatókör egy szoba és egy lámpa.

A út csak a Control Contract célkötés/tiltás/előfeltétel/timeout határainak igazolásával engedhető. Exposure és confidence nem helyettesíti a jogosultságot. B router csak későbbi külön döntés. A forráseszköz szobája nem hitelesített felhasználóazonosság.

ZOLI_HOME esetén HCL/SceneMaster tulajdonosi és kézi override audit szükséges. Robi terve szerinti Alexa-kizárás nem törli Zoli meglévő Alexa funkcióit. Cloud hangfeldolgozásnak példányonként külön privacy döntése van.

Állapot: MODULE PLAN ONLY. Sem flash, pipeline, Jev-integráció, router vagy lámpavezérlés nem készült ebben a munkában.
'@

$ignorePath = Join-Path $root '.gitignore'
$ignore = Get-Content -LiteralPath $ignorePath -Raw
if ($ignore -notmatch '(?m)^node_modules/$') {
    Add-Content -LiteralPath $ignorePath -Value "`n# Phase 1 private inventory and dependency cache`nnode_modules/`n12_INSTANCES/*/inventory/private/"
}
$readmePath = Join-Path $root 'README.md'
Add-Content -LiteralPath $readmePath -Value "`n## Aktuális projektmaster – 2026-10-06`n`nA korábbi indulási állapotleírás történeti. Aktuális struktúra, G0/G1/G2 kapuk és források: [PROJECT_MASTER](00_PROJECT/PROJECT_MASTER.md). ZOLI_HOME és ROBI_HOME külön a 12_INSTANCES mappában; voice modul a 13_INTERFACES alatt. A Phase 1 gyűjtő nem bővíti a runtime jogosultságait.`n"
$statusPath = Join-Path $root '00_PROJECT\PROJECT_STATUS.md'
Add-Content -LiteralPath $statusPath -Value "`n## 2026-10-06 – Phase 0–1 konszolidáció`n`nG0 struktúra és csak olvasási Phase 1 gyűjtő megvalósítása jóváhagyva. Régi fázisszámozás történeti. Aktuális projektmaster: PROJECT_MASTER.md. A teljes audit G1 elfogadása még függő; a régi júliusi rendszeradatok nem mai állapotok. Nincs új Home Assistant konfiguráció vagy írási runtime-képesség.`n"
$changesPath = Join-Path $root '11_CHANGELOG\CHANGELOG.md'
Add-Content -LiteralPath $changesPath -Value "`n## 2026-10-06 – Phase 0–1 struktúra és inventory`n`nJóváhagyott projektmaster, forrásbesorolás, 12_INSTANCES/ZOLI_HOME és ROBI_HOME, 13_INTERFACES/voice. Új, külön adminisztratív csak olvasási inventory gyűjtő; a régi fájlok és L0 runtime változatlanok. G1 audit elfogadás külön szükséges. Éles konfigurációmódosítás, deploy vagy eszközvezérlés nincs.`n"
Write-Output 'Jarvis documentation and collector installed; existing source files preserved.'
