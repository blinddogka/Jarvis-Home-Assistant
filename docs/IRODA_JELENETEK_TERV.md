# Iroda – három világítási jelenet

Dátum: 2026. október 12.

Állapot: **élőben létrehozva, konfigurációszinten ellenőrizve és sikeres fizikai fénypróbával igazolva**. A felhasználó a jelenlegi beszélgetésben jóváhagyta a három jelenet mentését és a mentések utáni automatikus újratöltést. Végrehajtás: 2026. október 12., 19:50, Europe/Budapest. A felhasználó visszajelzése szerint mindhárom jelenet fizikai fénypróbája megtörtént, és mindegyik jól működik. Hangvezérlés még nincs beállítva.

## Javasolt beállítások

| Jelenet | Mennyezeti spotok | Asztali LED | Polcos LED |
|---|---|---|---|
| Iroda – Fókusz | Mindhárom bekapcsolva, 90%, 4500 K fehér | Kikapcsolva | Kikapcsolva |
| Iroda – Pihenőfény | Mindhárom kikapcsolva | Kék, 25% | Magenta, 30% |
| Iroda – Esti hangulat | 1-es entitás: kék; 2-es entitás: magenta; 3-as entitás: ibolya. Mindhárom 20%. | Kék, 25% | Magenta, 30% |

A százalékok kezdeti javaslatok; a HA 0–255-ös fényerőskáláján a legközelebbi értékeket használjuk: 90% → 230, 25% → 64, 30% → 77, 20% → 51.

Színjavaslatok HS-formátumban: kék `[225, 100]`, magenta `[310, 100]`, ibolya `[270, 100]`. A Home Assistant a lámpa támogatott színmódjára alakítja ezeket; az eltérő lámpák látható színei különbözhetnek. A beállítások állandó fényt kérnek: Hue `off` effektus, asztali LED `stop_effect`, polcos LED `Solid`.

## Entitások és azonosítók

- Mennyezeti spotok: `light.hue_color_spot_1`, `light.hue_color_spot_2`, `light.hue_color_spot_3`.
- Asztali LED: `light.tableled`.
- Polcos LED: `light.shellyrgbwbedroom`.
- A mennyezeti `light.office_2` csoportot nem adjuk hozzá külön: ugyanazokat a spotokat vezérelné, és felülírhatná a külön színeket.
- A 2-es entitás megjelenített neve „Office celling 3”, a 3-asé „Office celling 2”. A fenti kiosztás entitásazonosítóra vonatkozik; fizikai sorrend még nincs igazolva.

| Tartós konfigurációazonosító | Név | Mentés után élőben igazolt jelenetentitás |
|---|---|---|
| `iroda_fokusz_v1` | Iroda – Fókusz | `scene.iroda_fokusz` |
| `iroda_pihenofeny_v1` | Iroda – Pihenőfény | `scene.iroda_pihenofeny` |
| `iroda_esti_hangulat_v1` | Iroda – Esti hangulat | `scene.iroda_esti_hangulat` |

Mindhárom jelenet mind az öt lámpa kívánt állapotát tartalmazza. A második ezért lekapcsolja a spotokat akkor is, ha az első vagy a harmadik után aktiváljuk. Az első lekapcsolja a két LED-szalagot.

## Ellenőrzött előkészítés

- Mind az öt lámpa élő állapotlekérdezése sikerült, egyik sem volt `unavailable` vagy `unknown`.
- A három Hue spot támogatja a színes fényt és a 2000–6535 K tartományú fehér színhőmérsékletet.
- Az asztali LED színt és színhőmérsékletet, a polcos LED színt támogat.
- A Home Assistant élő konfigurációs API-ján egy meglévő jelenet olvasása sikerült.
- Az „iroda” névre végzett élő entitáskeresés nem talált találatot. A három tervezett konfigurációazonosító külön GET-lekérdezése 404-et adott, és a három várható jelenetentitás sincs jelen: nincs észlelt azonosítóütközés. Az állapotlekérdezés nem talált lámpataglistás, tartós ID nélküli HA-jelenetet. Mentés előtt ezeket újra ellenőrizni kell.
- A helyi `scenes.yaml` régi állomány. A mentés az élő Home Assistant konfigurációs API-ján történjen, a távoli aktuális jelenetlista megőrzésével.

## Végrehajtott létrehozási művelet

A három jelenetet Fókusz → Pihenőfény → Esti hangulat sorrendben mentettük a Home Assistant saját konfigurációs API-ján. Mindegyik mentés után az API automatikusan újratöltötte a jeleneteket. Közvetlenül a mentések előtt is ellenőriztük az azonosítókat és az ideiglenes jeleneteket: ütközés és ideiglenes jelenet nem volt. A meglévő tartós jelenetek megmaradtak. Új Node-RED-folyamat nem készült; Samba-hozzáférésre nem volt szükség.

A mentési törzs a `IRODA_JELENETEK_DRAFT.json` fájlban található. Ezt változtatás nélkül mentettük a három tartós konfigurációazonosító alatt; a helyi JSON nem betöltött konfigurációs fájl. A helyi `scenes.yaml` régi állományát nem használtuk az élő jelenetek felülírására.

A mentés és újratöltés nem aktiválta az új jeleneteket. Mindhárom tárolt konfiguráció pontosan egyezik a JSON-tervvel; mindhárom jelenetentitás létrejött, és az öt lámpatagot tartalmazza. A 40 korábbi, API-n olvasható jelenetkonfiguráció változatlan, mind a 229 korábbi jelenetentitás megmaradt; összesen 232 jelenetentitás látszik.

Mindhárom újratöltés után, majd a végső ellenőrzéskor lekérdeztük a rendszerértesítéseket és a Repairs-listát WebSocketen. Új vagy megváltozott jelzés nincs: 0 rendszerértesítés, 0 nem mellőzött javítási jelzés; a 8 korábbi, mellőzött jelzés változatlan. A Core 2026.10.1 verzióval RUNNING állapotban maradt. Újraindítás nem történt; a művelethez kapcsolódó újraindítási vagy újrabootolási kérés nincs.

A mentés utáni ellenőrzéskor az öt lámpa be-/kikapcsolt állapota a mentés előtti állapottal egyezett. A későbbi fizikai fénypróbát a felhasználó elvégezte, és 2026. október 12-én megerősítette: a Fókusz, a Pihenőfény és az Esti hangulat jelenet is jól működik. Ez tulajdonosi visszajelzés; az asszisztens a próbák során nem végzett eszközvezérlést.

Bizonyítékok és helyi másolatok:

- Mentés előtti aktuális jelenetkonfigurációk és állapotok (helyi, nem feltöltött forrás: `iroda-scenes-evidence/2026-10-12T17-50-14-495Z-before.json`).
- Mentésenkénti ellenőrzések és hibajelzések (helyi, nem feltöltött forrás: `iroda-scenes-evidence/2026-10-12T17-50-14-495Z-progress.json`).
- Végső ellenőrzési eredmény (helyi, nem feltöltött forrás: `iroda-scenes-evidence/2026-10-12T17-50-14-495Z-after.json`).
- Telepítési segédprogram (helyi, nem feltöltött forrás: `iroda-scenes-install.mjs`): alapértelmezésben csak olvasás; a `--apply` élő írást végez, és külön jóváhagyást igényel. Ismételt telepítéskor az azonosítóütközés ellenőrzése megállítja.

## Későbbi hangvezérlés

Lehetséges hozzárendelések: „kapcsold fel a villanyt” → Fókusz; „pihenni szeretnék” → Pihenőfény; „esti hangulatot kérek” → Esti hangulat. Ezek jelenleg példák, nincs beállított hangparancs vagy választási automatizmus.

A jelenet egyszer beállítja a fényeket, nem tartja folyamatosan kényszerítve az állapotukat. Más meglévő automatizmus később módosíthatja őket; az együttműködés a későbbi hangvezérlés és a fizikai próbák során vizsgálandó.

Források: [irodai eszközleltár](IRODA_ESZKOZLISTA.md), élő HA-lekérdezések, [Home Assistant jelenetdokumentáció](https://www.home-assistant.io/integrations/scene/), [2026.10.1 jelenetmentési API](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/components/config/scene.py), [fényállapotok visszaállítása](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/components/light/reproduce_state.py).
