# HCL javítási terv: beállítások és motor-változtatások

> Verziópontosítás, 2026-10-13. A tulajdonos által megerősített legfrissebb HCL motor az [1.1.4-es forrás](../node-red/hcl-engine-v1.1.4.js). Az alábbi korábbi felmérés verzióhivatkozásai történeti adatok; most nem történt új élő flow-ellenőrzés.


Ez a dokumentum a 156 napos naplóelemzésből (helyi, nem feltöltött forrás: `hcl-log-elemzes.md`) következő konkrét javításokat tartalmazza. Semmi nincs élesítve: a beállítási értékeket a felhasználó állítja be, a motor új verziója fájlként készen áll, de nincs deploy-olva.

## Mire épülnek a javaslatok

A motor `darkness_score` számítását reprodukáltam a napló soraiból (`sun_az`, `sun_el`, `outlux_ema`), az élő helper-értékekkel. A reprodukció pontos: a logolt és a számolt pontszám különbsége a 13 780 vizsgálható sor 100%-ában az időjárás-komponens elvi tartományába (0 és 0,25 közé) esik. A javasolt értékeket ugyanezen az adaton szimuláltam.

**A gyökérok a kültéri fényszenzor skálája.** A `sensor.balcony_sensor_2c0ae8_balcony_illuminance` óránkénti mediánja:

| Óra | 6 | 8 | 10 | 12 | 13 | 15 | 17 | 20 |
|---|---|---|---|---|---|---|---|---|
| Medián (lx) | 52 | 255 | 600 | 1 500 | 2 291 | 2 621 | 319 | 9 |

A szenzor maximuma is csak ~8 900 lx, tehát sűrített skálán mér. Ehhez képest a jelenlegi 300/900 lx-es küszöbpár túl magasan van: a délelőtti 600 lx-es medián a 900-as „világos” határ alatt marad, ezért a rendszer délelőtt is sötétnek látja a világost.

## A. Beállítási javítások

Ezt a négy értéket a Home Assistant felületén kell átállítani (Beállítások → Eszközök és szolgáltatások → Segédek). Mind azonnal hat és bármikor visszavonható.

| Helper | Jelenlegi | Javasolt | Miért |
|---|---|---|---|
| `input_number.hcl_evening_outlux_ema_enter` | 300 | **120** | a szenzor esti tartományához igazítva (20 órakor a medián 9 lx) |
| `input_number.hcl_evening_outlux_ema_exit` | 900 | **500** | a délelőtti 600 lx-es medián így már „világos”; a `strongDayReset` küszöbe is 1 080-ról 600 lx-re esik |
| `input_number.hcl_evening_weather_gloom_boost` | 0,25 | **0,12** | az időjárás-komponens a nappali sorok 88%-ában hozzáad, mediánban 0,177-et |
| `input_number.hcl_toilet_morning_brightness` | 20 | **30** | a WC reggeli alapszintje, amit a felfutás tovább szoroz |

A `hcl_evening_use_room_daylight_estimate` maradjon bekapcsolva. A kikapcsolása nappal alig javítana (a küszöb feletti nappali sorok aránya 24,8%-ról csak 24,0%-ra menne), viszont az esti felismerést rontaná (99,6%-ról 90,8%-ra).

### A csökkentés iránya, nem a növelése

A `darkNormLowerIsDarker(érték, enter, exit)` függvényben az `exit` a „biztosan világos” határ: efölött a lux-komponens nullát ad. Az `exit` **emelése** ezért erősítené a sötétség-jelet, és a `strongDayReset` küszöbét (`exit × 1,2`) is feljebb tolná. A helyes irány mindkét küszöb csökkentése.

### Szimulált hatás

| Mérőszám | Most | Javasolt értékekkel |
|---|---|---|
| Nappal (10-16 h) ki tud lépni az esti állapotból | 75,2% | **88,7%** |
| Tíz órakor ki tud lépni | 56,8% | **89,3%** |
| „Erős nappal” reset teljesül (10-16 h) | 46,2% | **72,4%** |
| Esti felismerés (20-22 h) megmarad | 99,6% | **99,5%** |
| Tíz órás pontszám mediánja | 0,378 | **0,120** |

Az esti felismerés gyakorlatilag változatlan marad, mert este a szenzor 0-50 lx-et mér, ami minden vizsgált küszöbpárnál mélyen a „sötét” tartományban van.

## B. Motor-változtatások

Az új verzió teljes forrása: **`node-red/hcl-engine-v1.1.3.js` (helyi, nem feltöltött forrás: `../node-red/hcl-engine-v1.1.3.js`)**. Ez a jelenlegi v1.1.2 kód a lenti három változtatással, egyébként karakterre azonos. A fájl átment a `node --check` szintaxis-ellenőrzésen.

Beillesztés: Node-RED szerkesztő → `HCL Lighting Engine v1.0.0` tab → a bekötött `HCL Engine v1.1.2` node megnyitása → a teljes kód cseréje → a node átnevezése `HCL Engine v1.1.3`-ra → Deploy. A deploy éles művelet, a felhasználó dönt róla.

### B1. A reggeli ablak lejártakor újraértékelés

Ez javítja a naplóban 61 alkalommal megfigyelt hibás `morning → evening` váltást, ami tipikusan 10:00 és 10:20 között, 31-39 fokos napmagasság mellett történt.

A fázis a `ps.eveningActive` jelző alapján dől el, miután a reggeli ablak lejárt. Ez a jelző hajnalban áll be jogosan, és a reggeli ablak alatt érintetlen marad, mert a kilépés a `darknessScore <= exitScore` feltételen bukik. Tíz órakor ezért az öröklött esti állapot dönt. A `computePhaseInfo()` függvényben a `strongDayReset` blokk után:

```js
// v1.1.3: a reggeli ablakbol kilepve ne oroklodjon a hajnali esti allapot.
const morningJustEnded = Boolean(ps.wasInMorning) && !morning.inMorning;
if (morningJustEnded && ps.eveningActive &&
    Number(anchors.elevation ?? -999) >= Number(p.darknessSunElExit ?? 6)) {
  ps.eveningActive = false;
  ps.eveningHoldUntil = 0;
  ps.exitCandidateSince = 0;
  ps.lastSwitchTs = now;
  ps.lastSwitchReason = "morning_end_reeval";
  switchEvent = "evening->day";
}
```

A feltétel szándékosan csak a napmagasságot nézi, nem a pontszámot: ha a nap a kilépési küszöb (6°) felett áll, a délelőtt fogalmilag nem este. Borult délelőttön a detektor a szokásos úton, a `hcl_evening_confirm_sec` (600 s) türelmi idővel visszaléphet esti állapotba. A jelzőt a függvény a fázisdöntés előtt frissíti (`ps.wasInMorning = morning.inMorning;`), és `mutate: false` hívásnál csak a másolaton, tehát mellékhatás nélkül.

Új naplóérték: a `phase_reason` oszlopban megjelenhet a `morning_end_reeval`, ami közvetlenül számolhatóvá teszi, hányszor lépett közbe a javítás.

### B2. A reggeli felfutás alsó korlátja fix fényerejű szobákban

A `computeDesired()` a WC és a konyha reggeli fényerejét fix helper-értékből veszi, majd a felfutás szorzója ezt tovább csökkenti, egészen a szobánkénti `minBrightness` szintig (WC esetén 2%). A két mechanizmus duplán sötétít, ezért lett a WC reggeli átlaga 11,8%, minimuma 5%.

```js
// v1.1.3: a fix reggeli ertek (WC/konyha) mar maga a reggeli celszint,
// ezert a felfutas ne vigye a felenel lejjebb.
const rampFloor = (briFixed !== null)
  ? Math.max(DEFAULTS.minBrightness[room] ?? 2, Math.round(briFixed * 0.5))
  : (DEFAULTS.minBrightness[room] ?? 2);
briTarget = Math.round(briTarget * morningRampFactor);
briTarget = clamp(rampFloor, briTarget, DEFAULTS.maxBrightness[room] ?? 100);
```

Az A. pont szerinti 30-as beállítással együtt a WC reggeli minimuma 5%-ról 15%-ra emelkedik, a felfutás pedig 15%-ról 30%-ig fut, tehát megmarad. A lux-alapú szobákra a régi alsó korlát érvényes, azokat ez nem érinti.

### B4. A megerősítés alatti nappali fallback (v1.1.4)

Ez a hiba az éles debug-kimenetből derült ki, 2026-08-14 22:20-kor. A motor `day` fázist jelzett, miközben a nap 16,9 fokkal a horizont alatt állt, a kültéri szenzor 0,34 lx-et mért, és a sötétség-pontszám 1,00 volt.

Az ok: amíg a belépési megerősítés (`hcl_evening_confirm_sec`, 600 s) tart, az `eveningActive` jelző még hamis, és a fázisdöntés ilyenkor feltétel nélkül `day`-t adott. A `legacyTimeSegment` óra-alapú tartalék csak akkor futott, ha a detektor teljesen ki volt kapcsolva. Ez minden esti átmenetnél jelentkezik egy tíz perces ablakban, és minden deploy vagy újraindítás után is, mert a `context` nullázódik.

```js
// v1.1.4: a belepesi megerosites alatt ne adjunk vakon nappali profilt.
const sunBelowEnter = Number(anchors.elevation ?? 99) < Number(p.darknessSunElEnter ?? 3);
if (enterCandidate && sunBelowEnter) {
  phase = "evening";
  phaseReason = "darkness_pending";
  segmentForLux = "evening";
} else {
  phase = "day";
  ...
}
```

A napmagasság stabil kritérium: este monoton csökken, ezért nem okoz oda-vissza váltást. Reggel a `morning` ág megelőzi ezt a döntést, tehát a hajnali órákat nem érinti.

**Fontos korlát**: ez a javítás a naplózott fázist teszi helyessé, a kimenő fényerőt viszont sötétben nem változtatja meg. Az okát lásd a D. pontban.

### B3. Az éjszakai időjárás-állapotok felvétele

A `getWeatherGloomScore()` állapot-térképe nem ismerte a Home Assistant éjszakai állapotneveit, ezért ilyenkor csak a felhőzet-százalék számított. A jelenlegi élő állapot (`clear-night`) épp ide esik.

```js
"clear-night": 0.00, "partlycloudy-night": 0.35,
```

## D. Nyitott kérdés: az esti fényerő-csökkentés sötétben nem működik

A B4 hiba vizsgálata közben derült ki, hogy a `day` és az `evening` fázis **teljes sötétségben azonos fényerőt ad**. Az ok a `computeBrightness()` képletében van:

```js
const deficit = Math.max(0, targetLux - daylightLux);
const ratio = targetLux > 0 ? clamp(0, deficit / targetLux, 1) : 1;
let bri = briFull * Math.pow(ratio, gamma);
```

Ha a becsült nappali fény nulla, a `ratio` mindig 1, függetlenül attól, hogy a célérték 250 lx (nappal) vagy 190 lx (este). A fényerő tehát mindig a szobánkénti `briAtFullDeficit` értékre áll be. A célérték abszolút szintje elvész, csak a nappali fényhez viszonyított aránya számít.

Számolt példa sötétben:

| Szoba | `day` | `evening` | Különbség |
|---|---|---|---|
| `toilet` | 60% | 60% | 0 |
| `corridor` | 90% | 90% | 0 |
| `living` | 70% | 70% | 0 |

A napló ezt igazolja: a WC nappali átlaga 48,9%, esti átlaga 47,3%; a folyosóé 82,8% és 81,5%. A két fázis között gyakorlatilag nincs különbség, holott a konfiguráció szerint lennie kellene.

Ez azt jelenti, hogy a `DEFAULTS.targetLux` esti értékeinek hangolása ablaktalan helyiségben hatástalan. Két lehetséges irány, mindkettő érdemi viselkedésváltozás, ezért külön döntést igényel:

1. **Beállításból, kód nélkül**: a `hcl_sleep_start` korábbra hozása (jelenleg 23:45). Az éjszakai fázisban a WC és a konyha fix, alacsony értéket kap (`hcl_toilet_night_brightness` = 15), tehát az esti magas fényerő ideje lerövidül.
2. **Motorból**: szegmens-szorzó bevezetése a fényerő-számításba, hogy az esti és éjszakai szint sötétben is érvényesüljön, például `bri = briFull * ratio^gamma * segFactor`, ahol a `segFactor` nappal 1,0, este 0,7 körül. Ez minden szobát érint, ezért mérni kell a hatását.

## C. Higiénia

Ezek nem befolyásolják a fényvezérlés viselkedését, de a karbantarthatóságot igen. Végrehajtásuk külön döntés.

1. **A hangolás verziózása.** Az élő helper-értékek sehol nincsenek verziókövetve, a `hcl_phase_helpers.yaml` pedig eltérő alapértékeket tartalmaz és nincs betöltve (részletek: [hcl-phase-helpers.md](hcl-phase-helpers.md)). Érdemes a fájlt az élő értékekkel frissíteni, a `packages/` alá mozgatni, és a felületen létrehozott duplikátumokat törölni. Ha ez elmarad, egy visszaállítás a 2500/4500 lx-es alapértékekre ugrasztaná vissza a rendszert.
2. **A halott redőny-ág.** A motor `ROOMS` konfigjában szereplő öt entitás (`cover.living_right`, `cover.living_left`, `cover.living_door`, `cover.bedroom_right`, `cover.bedroom_left`) egyike sem létezik az élő rendszerben. A `getCoverPosition()` hiányzó entitásnál 100-at ad vissza, tehát a rendszer mindig nyitott redőnnyel számol. Vagy létre kell hozni az entitásokat, vagy ki kell venni őket a `windows` tömbökből.
3. **A parkolt verziók.** A tabon hét korábbi function node fekszik bekötetlenül (`v1.0.1`-től `v1.1.1`-ig). Ezek törölhetők.

## Az eredmény mérése

A javítások hatása ugyanabból a CSV naplóból mérhető, 1-2 héttel a beállítás után. Amit nézni kell:

| Mérőszám | Most | Cél |
|---|---|---|
| `day_active` aránya a `darkness_state` oszlopban | 3,2% | érdemben magasabb |
| `morning → evening` fázisváltások száma | 61 | közelítsen a nullához |
| Esti fázisú sorok 10 és 16 óra között | 846 sor / 74 nap | csökkenjen |
| WC reggeli fényereje | átlag 11,8%, min 5% | ne menjen 15% alá |

Az elemzés változtatás nélkül megismételhető ugyanazon a naplófájlon.

## Kapcsolódó dokumentumok

- HCL logelemzés (helyi, nem feltöltött forrás: `hcl-log-elemzes.md`): a megállapítások és a mögöttük álló adat
- [HCL Lighting Engine flow dokumentáció](hcl-lighting-engine-flow.md)
- [HCL fázis-helperek](hcl-phase-helpers.md)
