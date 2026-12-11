# PROGRESS

> Storia completa fino al 2026-10-30 → `.claude/PROGRESS_ARCHIVE.md`

## Stato attuale

### App
PWA mobile-first (Vanilla JS + Supabase) con due ruoli: **coach** e **atleta**.
Deployata su Vercel. Struttura modulare: `app.js`, `main.js`, `workout.js`, `analytics.js`, `wellness.js`, `auth.js`, `billing.js`, `nutrition.js`, `wearable.js`, `badges.js`, `team.js`, `branding.js`, `state.js`, `utils.js`.

### Funzionalità costruite

**Auth & onboarding**
- Login con magic link (Supabase Auth)
- Onboarding coach (nome, sport, obiettivo)
- Accettazione invite team

**Gestione atleti (coach)**
- Dashboard coach con lista atleti, cruscotto settimanale, analisi automatica
- Creazione/modifica/eliminazione atleti; invito via WhatsApp
- Editor schede: esercizi normali, Circuit/EMOM/AMRAP/Tabata, blocchi isometrici
- 6 template programmi (Full Body, Upper/Lower, PPL, Forza 5×5, Atletica, Ricomposizione)
- Duplica scheda da atleta / duplica sessione / copia su più atleti (replace o append)
- Progressione settimanale (serie/carichi) con serie_type
- Storico sessioni atleta con reply del coach
- Messaggistica coach ↔ atleta con badge non letti
- Calendario atleta (visualizzazione scheda per giorno)
- Macro/periodizzazione (mesociclo, fase, settimane)
- Branding personalizzabile (nome app, logo, colore primario)
- Gestione team (inviti via email, revoca)
- PDF report mensile white-label (brand coach, insight, PR, composizione)

**Allenamento live (atleta)**
- Schermata live allenamento con pallini set completati (tap + swipe) — vista anteprima/overview
- **Focus Mode** (START → full-screen, un esercizio alla volta): pager scroll-snap che riusa le card già renderizzate; pallini progresso globali + timer durata totale in alto; nav Indietro/Avanti (→ Fine Allenamento sull'ultimo)
- Timer recupero automatico per esercizio; timer isometrico con suono
- Log reale set (kg, reps, note); RPE adattativo set-by-set
- Video modal per esercizi; PR badge in tempo reale (e1RM)
- "Fine Allenamento" → bottom sheet con RPE sessione, stelle e nota al coach

**Analytics (atleta)**
- Progressi adattivi per obiettivo (5 KPI: ipertrofia, forza, potenza, resistenza, generico)
- Volume settimanale, sRPE, e1RM trend con selector esercizi
- ACWR, Monotonia/Strain di Foster, LSI, Scatter HRV vs Performance
- Radar chart profilo biologico, Peaking/Tapering chart, HRV trend + 7gg MA
- Body composition, Note coach, Best month, Personal Records

**Wellness**
- Quick wellness (sonno, stress, HRV, dolori, energia, umore)
- Injuries tracker; Badge non-letto per wellness

**Nutrizione**
- Log pasti giornaliero; Target macro (kcal, proteine, carboidrati, grassi)

**Badges & gamification**
- Sistema trofei 17 badge (comuni/rari/epici) — bacheca + striscia home atleta attive
- Streak giornaliero; toast award in tempo reale

**Wearable**
- Struttura pronta per Garmin/Polar/WHOOP (Coming Soon); edge function `wearable-proxy`

**Billing**
- Integrazione Stripe (checkout, webhook); edge functions `create-checkout-session` + `stripe-webhook`

**Push notifications**
- Edge function `send-push`; migrations: `push_migration.sql`

**Infrastruttura Supabase**
- RLS policies (v1, v2, v3 patch); Realtime migration
- Migrations: billing, messages, nutrition, team, wearable
- Progetto: `ncvmnoaelzdmuiqrvcjl`

**Design System**
- Coach Console: Archivo + IBM Plex Mono, palette oklch, card scure, topbar/sidebar scuri, icone SVG sidebar
- App Atleta v4: `body.is-athlete` scoped, un solo accento arancione, semantica verde/ambra/corallo per stati, micro-interazioni (count-up, ring sweep, sheen CTA)
- `theme-color` PWA = `#14181E` (blend seamless con topbar)

---

## Changelog recente

> Dettaglio completo delle sessioni **2026-10-14 → 2026-10-30** (Focus Mode atleta,
> redesign estetico coach pannello-per-pannello, round data-durability) →
> `.claude/PROGRESS_ARCHIVE.md`. Sintesi delle ultime sessioni qui sotto.

**Fix UI modale "Nuova Misurazione" lato atleta (v7.65, 2026-12-11)** — DEPLOYATO (commit `0510cc7`;
auto-deploy GitHub NON scattato → fallback `create_deployment` `dpl_Hwx4W5nJa9kVpkDZUNuPi2oZ1wLW`
production READY; live `sw.js`=`v7.65` + `var V='7.65'` + `.mo{…z-index:100000}` in `styles.css?v=7.65`
+ 2 `class="cbx" id="bc-` in index.html, via curl). **Follow-up immediato di v7.64**: il coach ha provato
il modale sul telefono (screenshot) → **confusionario + bottone "Salva" tagliato dalla bottom bar**. Due
difetti **solo lato atleta** (`body.is-athlete` ha la bottom bar; il coach ha la sidebar → non li vedeva).
**Cause verificate in codice**: (1) la regola base `input, select, textarea { width:100%; … }`
(styles.css:906) si applica **anche ai checkbox** — l'override blindato a styles.css:923 esclude
checkbox/radio ma non resetta quel `width:100%` → i due toggle (`#bc-skinfold-toggle`/`#bc-circ-toggle`),
privi di classe, diventavano pillole a tutta larghezza col label a capo; (2) overlay `.mo` a `z-index:200`
(styles.css:1229) **sotto** la bottom bar `.bottom-bar` a `z-index:99999` (styles.css:314) → la barra
copriva la parte bassa del bottom-sheet (il bottone Salva, index.html:1650). **Fix (cosmetico, riuso
componenti esistenti)**: (a) `index.html` — `class="cbx"` sui due checkbox (componente custom
`input[type=checkbox].cbx` styles.css:2381, specificità 0-2-1 batte la 906 → casella 20px con spunta ✓;
rimosso `accent-color` inline ridondante); (b) `styles.css` — `.mo` z-index `200→100000`, sopra la bottom
bar (come già fa `#mo-video` styles.css:1895) → **fix generale a tutti i bottom-sheet atleta**, non solo
questo modale. **Verifica Chromium reale a 390 e 360px** (`body.is-athlete`, bottom bar mostrata, modale
aperto coi due toggle espansi): checkbox `width=20px` (non full-width), `.mo` z-index computato **100000 >
99999** bottom bar, `elementFromPoint` sul bordo alto della barra colpisce l'overlay `.mo` (non la barra →
Salva non più coperto), screenshot = modale pulito + Salva interamente visibile; **0 errori di prodotto**
(l'unico "error" console era un 406 Supabase per l'utente e2e usa-e-getta già cancellato — sessione stale,
estraneo al fix). **Nota pratica di verifica**: il SW serviva la `styles.css` dalla cache `v7.64` → z-index
"vecchio" finché non ho forzato il reload del foglio con cache-busting (in prod lo risolve il bump versione).
**Gate**: diff cosmetico di 3 righe → self-review proporzionato (precedente v7.50/v7.57, niente spawn
agenti): nessuna regola `.mo` z-index concorrente (grep), toast a `z-index:100002` resta sopra il modale,
`.cbx` non rompe gli handler (leggono solo `.checked`). `node --check` sw.js OK. Nessun tocco a JS/cloud/RLS.
Bump 7.64→7.65 (sw.js + index.html). Piano: `~/.claude/plans/mossy-hatching-waffle.md`.

**Plicometria self-report + vista lato atleta (v7.64, 2026-12-11)** — DEPLOYATO (commit `45dd89e`;
auto-deploy GitHub NON scattato → fallback `create_deployment` `dpl_GQBw7JJgtLWRQ4WUQyxpocBnS1Vo`
production READY; live `sw.js`=`v7.64` + `var V='7.64'` + `openBodyCompModal(true)` in `analytics.js?v=7.64`,
via curl). **Segnalazione coach**: "avevamo fatto una sezione plicometria ma non si vede sull'app".
**Diagnosi (verificata in codice + live, NON un bug né deploy)**: la plicometria esiste ed è live da prima
(checkbox a scomparsa "Calcola BF% da pliche cutanee (Jackson-Pollock 3 siti)" nel modale coach `mo-body-comp`),
ma è **solo lato coach**. Il coach ha scelto (AskUserQuestion) di volerla **anche lato atleta**, e come scope
= **anche inserirla lui** (self-report), non solo vederla. **Tre gap trovati**: (1) l'atleta non aveva un
punto d'inserimento; (2) la card "Composizione corporea" in *Progressi* (`renderAthProgressi`, analytics.js)
mostrava solo peso/BF%, mai pliche/circonferenze; (3) **`saveBodyComp` faceva solo `saveDB()` locale, SENZA
push cloud** (`atleti.update`) → le pliche del coach non arrivavano all'atleta e un self-report atleta non
sarebbe durato (`saveDB` persiste solo in localforage; il push anthropo avveniva solo altrove —
`persistAnthropoFromWellness` wellness.js:832, `submitFB` app.js:5996, `saveAthleteEdits`). **Fix (additivo,
riuso del modale coach — niente reinvenzione)**: (a) `app.js` — nuova var di modulo `_bcTargetId` +
`openBodyCompModal(athleteMode=false)` che risolve l'atleta target (coach=`appState.selAthId`,
atleta=`window.mioIdLoggato`); `saveBodyComp` usa `_bcTargetId`, aggiunge **push cloud mirato**
`atleti.update({anthropo_history, weight?, bf?}).eq('id', ath.id)` con try/catch + toast onesto se fallisce
(paga anche il debito del push mancante lato coach), e fa **refresh contestuale** (atleta→`renderAthProgressi`,
coach→`renderBodyComp`). (b) `analytics.js` — card `ap-bodcomp` ora **sempre presente** con header + bottone
**"+ Misurazione"** (`openBodyCompModal(true)`) anche a storico vuoto (empty-state), e mostra **Σ pliche + 3
siti** (dettaglio ultima voce) + riassunto **circonferenze** (riuso di `circSummary`, analytics.js:1911).
Nessuna modifica a `index.html` (bottone generato in JS), **nessuna colonna/RLS nuova** (riuso
`atleti.anthropo_history`; policy `athlete_update_own`=`user_id=auth.uid()` / `coach_full` già esistenti).
**Verifica Chromium reale** (server statico locale, `window.Chart` stubbato per superare la guard di
`renderAthProgressi` offline, fixture atleta): card con bottone + Σ pliche per tile (47/40/36mm corretti) +
dettaglio + circonferenze; `openBodyCompModal(true)`→modale sul record giusto; compilazione pliche→
`calcBFFromSkinfolds` (33mm→10.0% BF)→`saveBodyComp`→voce con `skinfolds` + card refreshata; empty-state senza
crash; **0 errori/0 warning** console; screenshot 390px. **e2e RLS atleta reale**
(`[[supabase-rls-e2e-technique]]`): signUp atleta autoconfirm (uid reale) + riga `atleti` collegata via
`user_id` → **vero** `saveBodyComp` col client autenticato → `atleti.anthropo_history` persistito con pliche
`[7,13,10]` + `circumferences.waist=82` + weight 77.3 + bf 8.8 via `athlete_update_own`; read-back OK; **cleanup
SQL completo** (0 atleti, 0 auth.users residui). **Gate `/code-review high`**: **`[]` nessun finding** (verificati:
`_bcTargetId` sempre settato prima del save; branch refresh coach/atleta corretto — `mioIdLoggato` solo nel login
atleta; payload cloud condizionale → no azzeramento; `circSummary` hoisted; `renderAthProgressi` importato
app.js:29). `node --check` OK. Bump 7.63→7.64 (sw.js + index.html `var V`). Piano:
`~/.claude/plans/mossy-hatching-waffle.md`.

**Progressione data-driven — Round 1: motore suggerimento carico nel modale coach (v7.63, 2026-12-10)** —
DEPLOYATO (commit `c769059`; auto-deploy GitHub NON scattato → fallback `create_deployment`
`dpl_DjiE7n9MzBdu5xxK4ccnBqkQmpEb` production READY; live `sw.js`=`v7.63` + `suggestNextLoad` in
`utils.js?v=7.63` e banner `SUGGERIMENTO CARICO` in `app.js?v=7.63`, via curl). **Nuova direzione scelta dal
coach = correttezza/UX Progressione** (ragionando insieme su Macro vs Progressione: Macro è solo etichetta/
filtro, mentre Progressione aveva **oro sprecato** — `e1rmPerExercise`/`donePerExercise`/`setsPerExercise`
calcolati e salvati ma **mai riusati** per suggerire il carico; il "Prossimo carico" era una casella muta e il
coach ricalcolava a memoria). Innesto round 1 (scelto via AskUserQuestion) = **modale Progressione coach**;
comportamento = **advisory affianco** (non sovrascrive il piano). Il coach ha insistito su **metodologia S&C
dimostrata, niente numeri a caso**, e ha chiesto esplicitamente un **livello di confidenza**. **Motore**
`suggestNextLoad(exName, athId, {repTarget, rirTarget, programmedKg})` — funzione **PURA** in `utils.js` (legge
solo `DB.sessions`, nessuna dipendenza DOM; **workout.js NON toccato** → percorso live intatto; `_relAge`/
`_roundPlate` duplicati di ~10 righe di proposito perché utils è importato *da* workout → import ciclico
impossibile). **Base metodologica citabile**: e1RM/Epley (giudice oggettivo del trend, tetto ≤10 reps già
esistente), **2-for-2 NSCA** (trigger incremento), **doppia progressione** (framework reps→carico), **RIR↔%1RM
Zourdos 2016** (dimensiona il salto). **Logica**: top set reale ultima seduta → se range saturato/`+2` reps →
`+carico` (incremento per taglia carico: ≥60kg=5%, 30-60=3.5%, <30=2.5%, isolamento <20kg=+1.25; `×0.6` se RIR
target ≤1; arrotondato a disco 2.5/1.25); in-range → hold + "punta al top"; sotto-range → consolida; **guardia
anti-plateau**: e1RM `series[n-1] ≤ series[n-3]` (≥3 punti) → **stallo** = non aumenta, suggerisce deload −10%.
**Livello di confidenza** (chip) = `alta` (≥4 sedute) / `media` (2-3) / `bassa` (1) in funzione delle sedute
reali su quell'esercizio. **Onestà in UI**: schema reps non numerico ("al RIR") o nessuno storico → lo dice,
niente numeri inventati. **Banner nel modale** (`openProgressionModal`, app.js): a livello di **blocco** (non
per-settimana — stesso numero ovunque confonderebbe), "Usa Xkg su sett. N" riempie l'input `p-kg-${start}` solo
su tap (write via l'esistente `saveProgressionData`, nessuna colonna/RLS nuova); advisory "programmato X · dati
Y" quando differiscono. **Verifica Chromium reale** (import ES module, `DB.sessions` fixture): **11/11 scenari
numerici** (saturazione +2.5/+5, in-range hold, sotto-range, 2-for-2 su target singolo, **stallo→hold+deload**,
isolamento +1.25, non-numerico onesto, no-data); confidenza 1→bassa/2-3→media/4+→alta; vero `openProgressionModal`
su fixture → banner + chip "Confidenza Media · 2 sedute" + "Usa"→input `62.5` + advisory + no-data senza crash;
**0 errori console**; screenshot 390px ordinato e coerente col modale. **Gate `/code-review high`** (7 angoli
di persona, diff additivo +138 righe): **0 finding di correttezza** (save legge per-ID → banner anteposto non
rompe; onclick interpola solo numeri → no XSS; `reason` comunque `escHtml`); unico rilievo non-bloccante =
duplicazione `_relAge`/`_roundPlate` giustificata dall'import ciclico. **Nessun tocco Supabase/RLS/migrazioni**
→ e2e RLS non necessario. `node --check` OK. Bump 7.62→7.63 (sw.js+index.html). Piano:
`~/.claude/plans/ragioniamo-assieme-l-app-secondo-functional-wren.md`. **Round successivi (stesso motore)**:
R2 = casella live "Prossimo carico" atleta pre-compilata (riusa `suggestNextLoad`+`saveLiveNextLoad`); R3 =
bandierina stallo e1RM nel cruscotto coach; **Macro** (direzione diversa) = programmato vs realmente eseguito.

**Antropometria — circonferenze SX/DX + trend per-misura nel tempo (v7.62, 2026-12-09)** — DEPLOYATO
(commit `f70c871`; auto-deploy GitHub NON scattato → fallback `create_deployment`
`dpl_A3rzeukc6GNrnYJfVEcCqei7GMTn` production READY; live `sw.js`=`v7.62` + `renderCircTrend`/`CIRC_METRICS`
in `analytics.js?v=7.62` e `toggleCircInputs` in `app.js?v=7.62`, via curl). **Richiesta coach**: aveva
misurato Andrea Leali nei "punti classici" e voleva (1) scrivere i risultati e (2) vedere miglioramento/
andamento nel tempo **come l'e1RM per-esercizio**. Scelte via AskUserQuestion: misure = **circonferenze**
(vita/fianchi/torace + braccio/coscia/polpaccio) **distinguendo SX e DX** dove bilaterale; inserimento = nel
**modale coach "Composizione Corporea"** esistente (non lato atleta). **Perché basso rischio** (verificato di
persona in codice, i 2 Explore erano in disaccordo su full-replace vs upsert): `anthropo_history` è già
**JSONB** su `atleti` → nessuna migrazione per un campo nidificato nuovo; la write è la **stessa** già
validata di `saveBodyComp` → **e2e RLS non necessario**; il trend riusa il pattern e1RM-per-alzata
(`axChartOptions`/`axHonestRange`/`axAreaFill`/`axLastPointOnly` + selettore con persistenza localStorage
per-atleta). **Implementazione (additiva)**: (1) `index.html` — sezione a scomparsa "Circonferenze (cm)" nel
modale `mo-body-comp` (toggle gemello di quello pliche; input `bc-c-*` con righe SX/DX) + `#an-circ-metric`
(selettore) e `#an-bc-circ-chart` nel card Composizione Corporea. (2) `app.js` — `CIRC_FIELDS` (map id→chiave
`arm_l`/`arm_r`…), nuova `toggleCircInputs`, `openBodyCompModal` pre-compila le circonferenze dall'ultima voce
e riapre la sezione, `saveBodyComp` scrive `entry.circumferences` con **solo** le chiavi `>0` (full-replace per
data mantenuto di proposito, mitigato dal pre-fill). (3) `main.js` — `toggleCircInputs` esposta su window. (4)
`analytics.js` — `CIRC_METRICS` (3 assiali + 3 bilaterali), `circChart` a modulo, `renderCircTrend` (selettore
+ grafico; **bilaterali = 2 linee SX/DX** con legenda, così l'asimmetria è visibile) + `circSummary` nelle
righe storico. **Verifica Chromium reale** (import ES module, vero `saveBodyComp`/`renderBodyComp` su fixture,
`window.mySupabase` staccato): pre-fill ultima voce + apertura sezione, save con **chiavi parziali** → solo
`waist`/`arm_l`/`arm_r` (nessun azzeramento, peso/BF/pliche preservati), selettore elenca solo metriche con
dati, bilaterale "Braccio" = 2 dataset SX/DX + legenda, assiale "Vita" = 1 dataset con dati cronologici,
storico mostra "· Circonf:", atleta senza circonferenze → selettore/grafico azzerati; screenshot a 390px OK;
**0 errori console**. **Gate `/code-review high`** (pass personale sui 7 angoli, diff piccolo/additivo): **1
finding reale CONFERMATO** → `renderBodyComp` usciva nel ramo **empty-state** (`history.length===0`) **prima**
di `renderCircTrend`, lasciando selettore+grafico dell'atleta precedente visibili per un atleta mai misurato
(bleed cross-atleta) → **corretto** chiamando `renderCircTrend(ath, [])` nel ramo vuoto (riusa la logica di
clearing); ri-verificato in browser (A con circ → B senza history → UI azzerata). `node --check` OK su tutti i
file. Bump 7.61→7.62 (sw.js + index.html). Piano:
`~/.claude/plans/ho-fatto-la-antropometria-whimsical-bentley.md`.

**Focus Mode d'elite — Round 4: interval-timer immersivo Circuit/EMOM/AMRAP/Tabata (v7.61, 2026-12-09)** —
DEPLOYATO (commit `3e0b6da`; auto-deploy GitHub NON scattato → fallback `create_deployment`
`dpl_BwL9JeGQp5W7oSjiyQC2tBkr5DjJ` production READY, alias `coach-os-lime.vercel.app`; live `sw.js`=`v7.61`
+ firme `_syncCircuitChrome`/`focus-circuit-running`/`_leadInBeep`/`_phaseCue`/`circuit-done` presenti in
`workout.js?v=7.61` live, via web_fetch). Direzione scelta dal coach dopo i round righe-set/Wake Lock:
rendere le modalità metaboliche un punto di forza. Scelte via AskUserQuestion: **full-screen color-flood**
+ **lead-in 3·2·1 + toni distinti**. **Diagnosi** (Explore + lettura codice): la macchina a stati
(`startCircuit`/`_tickCircuit`+`_tickEmom`/`_tickAmrap`/`_tickTabata`) era completa ma in Focus era un
numeretto in card; beep secco solo a fase finita; `_focusCardDone` cercava `.dot` che i circuiti non hanno
→ **mai completati** (pallini globali `.fdot` mai pieni); interval orfano se scorri via. **Fix (additivi,
nucleo state-machine NON reinventato)**: (1) **flood immersivo CSS-first** — `.circuit-timer-box.circuit-running`
promossa a `position:fixed;inset:0` col colore di fase via var `--flood` (settata inline da JS, riusa i token
fase già esistenti: work=`--teal`/arancio, rest-ex=`--amber`/giallo, rest-round=`--blue`, tabata=`--coral`),
countdown `clamp(96px,38vw,200px)`, chrome pager nascosta (il circuito possiede lo schermo); gating via classe
`focus-circuit-running` sull'overlay (toggle da `_syncCircuitChrome`, solo se running **e** `focus-lock`).
(2) **Audio**: helper parametrico `_beep(freq,dur,vol)` (riusa `sharedAudioCtx`), `_phaseCue(isWork)` tono
acuto 1046Hz=lavoro / grave 523Hz=recupero + vibrazione, `_leadInBeep` 660Hz a 3·2·1 (dedup `state._cuedSec`);
"preparati" a START riusa `_focusCountdown`. (3) **Completamento**: `circuit-done` sul `.circuit-block` +
`_focusCardDone` esteso (card con `.circuit-block` → done se `circuit-done`) → `.fdot` si riempie; `_markCircuitDone`
→ `updateFocusChrome`. (4) **Cleanup**: `_stopAllCircuits` da `exitFocus`; `_resetCircuitUI` azzera flood/done/chrome.
(5) `circ-next-${i}` "↳ poi: X" nelle build fn (standard/EMOM/Tabata). **Verifica Chromium reale** (harness con
vero `startCircuit`/`_tickCircuit` su fixture, spy su AudioContext per contare i beep, body.focus-lock): tutti e
4 i modi — standard (flood teal→amber→blue, lead-in `660·660·660`, toni `1046`/`523`, completamento `880`,
`circuit-done`+`fdot=1`, chrome ripristinata), EMOM (flood teal, MINUTO 1/2, fixed), AMRAP (flood blue, lead-in,
"TEMPO!", done), Tabata (flood coral, sequenza beep esatta, COMPLETATO). `position:fixed` confermato reale
(nessun antenato trasformato); screenshot flood LAVORO(arancio)/RECUPERO(giallo) a 390px; **0 errori console**
di prodotto. **Gate `/code-review high`**: `[]` nessun finding (nota latente non-bloccante: `_focusCountdown`
condivide la guard `_focusCdRunning` col countdown di sessione — non collidono oggi perché il layer copre START).
Nessun tocco Supabase/RLS/migrazioni → e2e RLS non necessario. `node --check` workout/sw OK. Bump **7.60→7.61**
(index.html + sw.js; NB v7.60 già usata dal fix anthropoHistory). Piano:
`~/.claude/plans/dobbiamo-assplutamente-migliorare-la-gleaming-teapot.md`. **Round successivi Focus Mode**
mappati: riepilogo finale "wow" · readiness live · notifica "recupero finito" in background.

**Refinement — merge non-distruttivo anthropoHistory (v7.60, 2026-12-09)** — DEPLOYATO
(commit `140cabe`; auto-deploy NON scattato → fallback `create_deployment`
`dpl_5NimcLkueJSeQcow4KjRpKpHkvrm` production; live `sw.js`=`v7.60` + `upsertAnthropo`
presente in `utils.js`/`wellness.js`/`app.js?v=7.60`, via curl). Follow-up del rilievo
non-bloccante emerso al gate di v7.59. **Due problemi** (verificati con Explore sulla mappa
`anthropoHistory`): (1) `persistAnthropoFromWellness` faceva **dedup per data con
sostituzione piena** → se il coach salvava una misurazione composizione **oggi** (voce con
`skinfolds`/`notes` da `saveBodyComp`) e poi l'atleta confermava il check-in Wellness lo
stesso giorno, la voce veniva sovrascritta e `skinfolds`/`notes` persi (li legge/mostra
`renderBodyComp`, analytics.js:1874); inoltre BF vuoto → scritto `0` (azzerava il BF). (2)
`submitFB` (fine-allenamento classico, **ancora raggiungibile** via `index.html:1072`;
fallback quando si entra in `'sessione'` senza passare dal check-in — ingressi diretti
`app.js:2477/2709/2913/2921`) faceva **push senza dedup** → dopo v7.59 possibile **doppione
stesso-giorno** se check-in + submitFB giravano entrambi. **Fix**: nuovo helper condiviso
**`upsertAnthropo(history, next)`** in `utils.js` (upsert per data con merge
`{...esistente, ...next}`; i chiamanti passano **solo** le chiavi da scrivere → `bf` omesso
se non inserito ⇒ non azzera il BF/skinfolds/notes già presenti). Usato da
`persistAnthropoFromWellness` (+ payload cloud `bf` condizionale, non sovrascrive
`atleti.bf` se vuoto) e da `submitFB`; **`saveBodyComp` NON toccato** (editor coach a
sostituzione piena di proposito, deve poter svuotare note/pliche). **Verifica Chromium
reale** (harness ES-module, Supabase stubbato): 5/5 scenari — (1) coach same-day + BF vuoto
→ 1 voce, peso aggiornato, skinfolds/notes preservati, `bf` **non** azzerato, payload cloud
**senza** `bf`; (2) BF inserito → `bf` aggiornato + preservati gli altri campi; (3) nuova
voce senza chiave `bf` (reader `h.bf != null` = "non misurato"); (4) submitFB stesso giorno
→ **niente doppione** (merge in loco); (5) peso vuoto → no-op. 0 errori console di prodotto
(solo favicon 404). **Gate** sui 7 angoli (diff +34 righe, 3 file): nessun rilievo bloccante
(l'unico comportamento rimosso è lo zero-forzato del BF = il difetto stesso; nessun reader
dipende da voci duplicate). `node --check` OK. Nessuna migrazione/colonna/RLS nuova (stesso
write `atleti.anthropo_history` già validato) → e2e RLS non necessario. Bump 7.59→7.60
(sw.js+index.html `var V`).

**Bugfix — peso atleta durevole dal check-in Wellness (v7.59, 2026-12-08)** — DEPLOYATO
(commit `2e27ef9`; auto-deploy NON scattato → fallback `create_deployment`
`dpl_4MDTzyQULtA8g9U1KU3aB9bQ2A7n` production; live `sw.js`=`v7.59` + 4 occorrenze
`persistAnthropoFromWellness` in `wellness.js?v=7.59`, via curl). **Segnalazione coach**:
Andrea Leali non riusciva ad aggiornare il peso in Wellness — fermo a **74.5kg**, "non
succede niente". **Root cause verificata su codice + dati reali Supabase** (non indovinata):
`anthropo_history` di Andrea = **una sola voce** del 2026-07-22 (74.5), mai aggiornata in ~64
sedute. Il campo `w-weight` (`oninput=upW`) finiva solo in `DB.wellness.weight` **volatile**;
`saveWellnessCloud` **non** spediva `weight`/`bf`; l'**unica** scrittura su `anthropoHistory`
era nel vecchio `submitFB` (app.js:5830), **mai** nel percorso Focus Mode (`_saveAndSend`,
workout.js) → per gli atleti in Focus il peso non arrivava **mai** al dato durevole letto dal
coach (`atleti.weight`=71.5 è un campo separato, impostato alla creazione; il grafico
composizione legge `anthropoHistory`). **Fix** (additivo, `wellness.js`): nuovo
`persistAnthropoFromWellness()` chiamato da `confermaWellnessLive()` ("Conferma stato & inizia")
→ legge `w-weight`/`w-bf`, dedup per data su `anthropoHistory` (come `saveBodyComp` coach,
app.js:5618), aggiorna `ath.weight`/`ath.bf`, `saveDB` + upsert `atleti.anthropo_history`+
`weight`+`bf` sul cloud (RLS `athlete_update_own`, **stesso write già usato da submitFB** →
RLS già validata). No-op se peso vuoto/≤0. **Verifica Chromium reale** (harness: import
`wellness.js`, Supabase stubbato per catturare table+payload, atleta con 1 sola voce storica):
nuova voce oggi 78kg/14.2% (history 1→2), `ath.weight` aggiornato, update su `atleti` con
`.eq('id',…)` corretto, **dedup stesso-giorno** (2° giro 79 → resta 2 voci, aggiorna in loco),
no-op su peso vuoto; 0 errori console di prodotto (solo favicon 404). **Gate review** (diff +52
righe, 7 angoli): 1 rilievo basso/medio **non bloccante** (merge distruttivo se il coach ha
salvato una body-comp oggi con skinfolds/note → sovrascritta; BF vuoto→0 come il vecchio
submitFB, non regressione) → coach ha scelto **deploy così com'è** (rifinitura non-distruttiva
rimandata). Dato di Andrea **non toccato** (lo aggiorna lui). `node --check` OK. Bump 7.58→7.59
(sw.js+index.html `var V`).

**Focus Mode d'elite — Round 3: Screen Wake Lock, schermo sempre acceso (v7.58, 2026-12-08)** — DEPLOYATO
(commit `c959092`; auto-deploy NON scattato → fallback `create_deployment` `dpl_AhYQiqwFEPZS…` production;
live `sw.js`=`v7.58` + `requestWakeLock`/`navigator.wakeLock` presenti in `workout.js?v=7.58`, via curl). Direzione scelta dal coach dopo i round
righe-set: **affidabilità sul campo**. Il buco più fastidioso: lo schermo si spegne a metà serie/durante il
recupero. Scelte del coach (AskUserQuestion): **solo Wake Lock** (niente notifica di sistema fine-recupero —
rimandata) + schermo acceso per **tutto l'allenamento** (START→Fine, non solo durante il recupero). Explore ha
confermato **zero uso di Wake Lock** nel codebase. **Nota chiave**: col Wake Lock l'app resta in foreground →
il timer recupero (che usa `endTime=Date.now()+sec*1000` assoluto) gira preciso e **suono+vibrazione partono
già oggi** (`playTimerEndSound`) → bastava il Wake Lock, nessun tocco a timer/audio. **Fix** (additivo,
feature-detected, `workout.js`): helper `requestWakeLock()`/`releaseWakeLock()` (guard `'wakeLock' in
navigator` → no-op su iOS <16.4; `release` event azzera `_wakeLock`; catch su NotAllowedError → nessun crash;
`releaseWakeLock` azzera `_wakeLock` **sincrono** prima dell'`await` così la ri-acquisizione non vede un
sentinel stale) + listener `visibilitychange` modulo-level che **ri-acquisisce** al ritorno in foreground
SOLO se `body.focus-lock` (il sentinel si auto-rilascia quando la tab va in background). Agganci: `requestWakeLock()`
in `startFocus` (dopo `unlockAudio`, è user-gesture → request valida), `releaseWakeLock()` in `exitFocus` (che
`endWorkout`/`focusBack`/chiusura chiamano già → un solo punto di rilascio). **Verifica Chromium reale** (harness
Focus con **spy** su `navigator.wakeLock.request`): startFocus → request ×1 + focus-lock; background (sentinel
`release`) → invariato; foreground in Focus → **re-acquire ×2**; exitFocus → **release ×1** + focus-lock off;
foreground SENZA focus → nessun re-acquire; request che **rifiuta** → nessun throw; 0 errori console di prodotto.
**Gate**: diff 31 righe (async + 1 listener) → self-review mirato (race doppia-acquisizione non raggiungibile
coi 2 chiamanti reali; release fire-and-forget corretto; nessun comportamento rimosso) + verifica browser dell'
intero ciclo. `node --check` OK. **Onestà coi limiti**: l'headless prova il *wiring*, non il comportamento
hardware → il coach lo prova sul telefono via **HTTPS live** (il Wake Lock richiede secure-context: il server
locale http da telefono NON l'avrebbe attivato — falso negativo). Nessun tocco Supabase/RLS. Bump 7.57→7.58.
**Nota sessione precedente**: reset password atleta TOTTI (`totti@gmail.com`) via SQL su richiesta coach.
**Round successivi Focus Mode**: notifica "Recupero finito" (riusa SW+permesso login) · riepilogo finale "wow"
· readiness live · interval-timer per Circuit/EMOM/AMRAP.

**Focus Mode d'elite — Round 2: rifinitura UX "chiara/comoda/ordinata" (v7.57, 2026-12-07)** — DEPLOYATO
(commit `fc1ca9e`; il coach l'ha prima provato in locale; auto-deploy NON scattato → fallback
`create_deployment` `dpl_HzF3dUmcKM7p…` production; live `sw.js` = `v7.57` + firme `span>Ultima<` /
`ax-wk-chart--empty` / "tocca per confermare la serie" in `workout.js?v=7.57` + regola CSS empty, via curl). Il coach ha mandato uno **screenshot reale su
telefono** della Focus Mode (bench press, 2×2•75kg) chiedendo un controllo di chiarezza/comodità/ordine.
Valutazione (critica mia + Explore per ancorare i fix al codice): impianto giusto (caselle kg/reps grandi
come eroe, ✓ chiaro), ma 3 difetti che l'atleta nota subito. Scelte del coach via AskUserQuestion: **pulizia
piena** + **hint riscritto** (NO riordino DOM). 4 fix, **tutti scoped a `.focus-stage`, zero impatto
anteprima/logica**: **(1)** intestazione colonne che collideva ("PRECEDENTEKG" — `.ax-sr-head span` senza
`overflow`, colonna `minmax(0,1fr)` che su card stretta scendeva sotto la larghezza di "PRECEDENTE") →
aggiunto `min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap`, `letter-spacing
.1em→.04em`, label **"Precedente"→"Ultima"** (più corta, linguaggio coerente), contrasto `--dim2→--muted`;
**(2)** hint obsoleto *"tieni premuto per registrare rep/kg reali"* (falso col nuovo modello tap-to-complete)
→ riscritto **"✓ tocca per confermare la serie · tieni premuto una riga per modificare (RPE, note)"**;
**(3)** grafico "Carico fatto/settimana" che per atleti senza storico era un **riquadro vuoto** che allungava
la card → classe marcatore `.ax-wk-chart--empty` + `.focus-stage .ax-wk-chart--empty{display:none}` (appare
solo con storico); **(4)** "Prossimo carico" che competeva visivamente → defilato in Focus (flex-start,
`--muted`, hairline di separazione, opacity .58). **Verifica Chromium reale** a **360px e 390px** (harness
Round 1 esteso con un esercizio senza storico): `getBoundingClientRect` degli span header → **nessuna
sovrapposizione** (Ultima.right=106 < kg.left=112 < kg.right=174 < reps.left=180 a 360px), header legge
"ULTIMA · KG · REPS", hint nuovo testo, 2 grafici empty → `display:none` in focus + 1 con dati → visibile,
nextload flex-start+opacity .58; 0 errori console di prodotto; screenshot a 390px = card nettamente più corta
e ordinata vs lo screenshot del coach. **Gate**: diff cosmetico (CSS + 3 stringhe statiche, nessuna logica
né dato utente verso innerHTML) → self-review del diff proporzionato + verifica browser a 2 larghezze
(sostituisce lo spawn di agenti per un cambio di questa taglia). `node --check` OK. Nessun tocco a
Supabase/RLS. Bump 7.56→7.57 (sw.js+index.html). **Nota sessione**: fatto anche un **reset password atleta
TOTTI** (`totti@gmail.com`, user_id `b4209344…`) su richiesta del coach via SQL su `auth.users`
(`encrypted_password = extensions.crypt(pwd, gen_salt('bf'))`, verificato `password_ok=true`) — chiarito che
il login atleta è: codice solo al **primo accesso** → poi **email+password** scelti dall'atleta (non c'è un
bottone in-app per resettare la password atleta → possibile feature futura). **Round successivi Focus Mode**
mappati: Screen Wake Lock + notifica fine recupero in background · readiness live · riepilogo finale "wow" ·
interval-timer per Circuit/EMOM/AMRAP.

**Focus Mode d'elite — Round 1: righe per-serie inline "Previous + tap" (v7.56, 2026-12-07)** — DEPLOYATO
(commit `606fe02`; il coach l'ha prima provato in locale `python3 -m http.server`; auto-deploy GitHub NON
scattato → fallback `create_deployment` `dpl_5mtSZwYyBnaP…` production; live `coach-os-lime.vercel.app/sw.js`
= `v7.56` + firme `commitSet`/`_completeSetRow`/`ax-set-rows` presenti in `workout.js?v=7.56` live, via curl).
Nuova direzione scelta dal coach:
rendere la **Focus Mode un punto di forza**. Sotto-direzione scelta via AskUserQuestion = **velocità di
log**, col dolore reale dichiarato = **"manca contesto/guida durante"** → fuse in un'unica superficie.
**Sostituiti i "pallini" (solo in Focus) con righe per-serie inline stile colonna "Previous" di Hevy**:
ogni serie = `# · Previous (quella serie la volta scorsa, da setsPerExercise + età) · input kg · input reps
· Δ (↑/↓/= vs volta scorsa) · ✓`. Un tap su ✓ completa il set su valori **precompilati** (target/
autoregolazione) → meno attrito **e** più contesto. **Principio: non reinventare** — estratto nucleo comune
**`commitSet(exI,setL,{kg,reps,rpe,autoRest})`** da `saveRealLog` (che ora è un sottile wrapper del modale);
anche `saveTimerSet` (iso) e la nuova `_completeSetRow` convergono lì → un solo percorso di salvataggio (PR
via `_checkSetPR`, autoregolazione RPE, rest auto, `updateLiveTotals`). **I pallini `.dot#ld-i-l` restano nel
DOM** come fonte di verità dello stato "done" (zero modifiche a `updateLiveTotals`/`_focusCardDone`/resume):
lo switch pallini↔righe è **puro CSS scoped a `.focus-stage`**. Nuove `_buildSetRows` inline in `loadLive`
(header KG/REPS, Previous per-serie con fallback al top set, precompilazione target, varianti iso=tasto Timer
/ VBT=input testo / superset=accento viola), `_updateSetRowDelta` (delta live `oninput`, soppresso per VBT),
`attachSetRowEvents` (long-press → modale editor avanzato, **event delegation su `#lv-exs`** per non
accumulare listener). Colonna "Target" **tolta** (ridondante con l'header card) → layout a 6 colonne, leggibile
a 390px; rimosso lo spinner nativo che clippava i numeri. **Verifica Chromium reale** (vero `loadLive` su
fixture: 3 normali + 1 iso + superset A/B, import ES module): 14 righe, Previous per-serie corretto (7×95kg · 2
sett. fa), prefill kg=100/reps=6 da target, delta +10 verde, tap ✓ → `realLog` scritto + `ld-0-0.done` + PR
badge (e1RM 130>118) + guard doppio-tap, iso=tasto Timer senza input, superset ok, **resume** confermato
(stato che sanguina da `scheduleLiveProgressSave` → righe ripristinate done), anteprima invariata (pallini già
nascosti by-design). 0 errori console di prodotto (solo `vibrate` bloccato su click programmatico + favicon).
**Gate `/code-review high`** (2 reviewer paralleli): reviewer A **0 difetti**; reviewer B 3 candidati →
**HIGH refutato** (tap ✓ su riga autoregolata vuota scrive {rep,0} ma `donePerExercise`/`setsPerExercise`
sono guardati da `sKg>0` a `workout.js:1387`, volume identico al vecchio path, nessuna corruzione del
"Previous"), **MEDIUM corretto** (auto-rest ora saltato per iso via flag `autoRest:false` → comportamento
storico preservato), **LOW corretto** (delta VBT soppresso). Nessun tocco a Supabase/RLS/migrazioni → **e2e
RLS non necessario** (solo compute/presentazione + `realLog` già durabile/validato). `node --check` OK.
**Al deploy**: bump asset-version 7.55→7.56 (sw.js + index.html), commit (trailer co-author), push, fallback
`create_deployment` + verifica `curl …/sw.js`. **Round successivi mappati** (stessa direzione): affidabilità
sul campo (Screen Wake Lock + notifica fine recupero in background), readiness live che modula i suggerimenti,
riepilogo finale "wow" (PR centrati/volume vs ultima/record), interval-timer dedicato per Circuit/EMOM/AMRAP.
Piano: `~/.claude/plans/dobbiamo-assplutamente-migliorare-la-goofy-dawn.md`.

**Analytics coach — "Fiducia: i numeri devono essere veri" (v7.55, 2026-12-05)** — DEPLOYATO
(commit `acb60b2`; auto-deploy NON scattato → fallback `create_deployment` `dpl_AiUVz…` production;
live `coach-os-lime.vercel.app/sw.js` = `v7.55` + `weekKeyOf` presente in `analytics.js` live, via curl).
**Round 2 della direzione correttezza/UX analytics** scelta dal coach (dopo il round 1 e1RM per-alzata
v7.53): fatto scegliere la sotto-direzione via AskUserQuestion → **"Fiducia"** (fix di correttezza, nessun
dato nuovo mostrato). 4 fix, **tutte le cause verificate sui dati reali Supabase**, non indovinate:
**(1) Asse settimanale per CALENDARIO reale (root cause).** Tutte le aggregazioni usavano `s.week` = il
numero di **microciclo riusato a ogni blocco**: verificato che Andrea Leali ha **65 sedute su ~26 settimane
reali ma solo 10 valori `week`**, col `week=1` che contiene sedute da **giugno a ottobre**. È questa la
radice dell'allarme **Monotonia implausibile** (prova numerica sui suoi dati: vecchio raggruppamento →
`week=2`=**6.14**, `week=4`=**5.89**; nuovo per settimana di calendario → ultima settimana reale =
**0.85** corretta). Nuovi helper `weekKeyOf`/`weekLabel`/`weekSpanDays` (lunedì → chiave "YYYY-MM-DD",
sort = cronologico); reinstradati `weeks`/`validWeeks`, spark bars, Foster (`lastWeek`), Peaking,
`renderE1rmChart`. **NON toccato** il percorso di scrittura di `s.week` (resta contatore editor schede).
**(2) ACWR split per SEGNALE reale** invece che per la stringa `session_type` inquinata (verificato: 32
sedute di bilanciere hanno un **nome di fase** come type → finivano nel track "Campo" sbagliato):
Tonnellaggio = `vol>0`, Campo = `vol<=0 && sRPE>0`. Nuovo livello `'na'` → "Non applicabile" (niente più
falso "Dati insufficienti" perenne per gli atleti di sola palestra). **(3) Badge Peaking dalla fase
programmata reale** (`s.phase`, popolata: Accumulo/Intensificazione/Scarico/Realizzazione) con mappatura
Accumulo→Accumulo, Intensificazione/Realizzazione/Picco→Peaking, Scarico/Deload→Tapering; fallback
all'euristica vol/e1RM solo se `phase` vuota. **(4) Radar onesto**: il titolo "Stato Attuale vs Picco
Storico" disegnava **un solo poligono** → aggiunto 2° poligono di riferimento (100 sugli assi
normalizzati-vs-picco, tratteggiato) + **HRV senza cap a 100** (supercompensazione ora visibile, scala
`suggestedMax` elastica). **Verifica in Chromium reale** (vero `renderAnalytics` su fixture con week
riusati + session_type misto venue/fase + phase popolata, Chart stubbato per catturare le config): **0
errori console**, spark+Peaking label = date (02/11…30/11, non W1), ACWR Gym popolato anche con type-fase +
Campo='na', badge='Peaking' da `phase`, radar 2 dataset + HRV score 168 (>100). Prova numerica Foster su
dati reali di Andrea (vecchio vs nuovo). Gate **`/code-review high`**: **0 finding** (cross-file ACWR `'na'`/
`null` già gestito da tutti i consumer in app.js — `value ?? '—'`, filtro `value!==null` prima di
`toFixed`; il check `=== 14` del Peaking è esatto perché le chiavi date-only si parsano in UTC, provato a
cavallo del DST; nessuna stringa utente nuova verso `innerHTML`). Solo compute/presentazione client-side,
nessuna migrazione, nessuna scrittura cloud → **e2e RLS non necessario**. Bump asset-version 7.54→7.55
(sw.js + index.html). **Prossimo round possibile** stessa direzione: **insight affidabili** (soglie
anti-falso-allarme su Monotonia/ACWR ora che l'asse è onesto) oppure **Peaking chart** (etichette e
leggenda del 2° poligono radar), oppure far riscegliere direzione al coach (completezza/sintesi, già
discusse: aderenza, infortuni in-context, trend wellness per-componente).

**e1RM — tetto reps 6→10 + backfill storico (v7.54, 2026-12-04)** — DEPLOYATO (commit `a8e80d2`).
Follow-up immediato di v7.53: il coach ha segnalato che **non vedeva il selettore** su Andrea Leali.
**Root cause verificata su Supabase** (non indovinata): Andrea ha 64 sessioni, **0 con e1RM**
(`e1rm_per_exercise={}`, `max_e1rm=0` ovunque) pur **registrando kg+reps** (`done_per_exercise` pieno).
Motivo: il calcolo e1RM scattava **solo per reps effettive (reps+RIR) ≤ 6** (`workout.js:1298` e
`_checkSetPR` `:2882`), tarato sulla forza pura; Andrea allena **ipertrofia (6-15 reps, con RIR)** → e1RM
**mai** calcolato → card/radar Forza/Peaking/selettore vuoti per lui e per ogni atleta ipertrofico. Il
selettore v7.53 era corretto: nascosto perché `e1rmPerExercise` vuoto. **Decisione del coach (S&C)**:
alzare il tetto a **≤10 reps effettive** (Epley ragionevole fino a ~10; esclude 12-15 dove degrada) +
**ricalcolare lo storico**. **Fix client**: soglia `6→10` nei 2 siti (`updateLiveTotals` + `_checkSetPR`) +
commenti (sessioni **future**). **Backfill cloud** (SQL, una tantum): `e1rm_per_exercise` + `max_e1rm`
ricalcolati via Epley dai `done_per_exercise` già salvati (reps 1-10, kg>2.5, esclusi speed/≤2.5kg), solo
sulle righe con e1RM vuoto (additivo) → **22 sessioni aggiornate** (tutte di Andrea; 17 alzate distinte).
NB il backfill **non ha il RIR storico** (non salvato per-set) → valori leggermente conservativi vs il
live, differenza trascurabile. **Dry-run prima dell'UPDATE** (valori verificati a mano: Leg Press 160×6→192,
Calf Raises 15 reps correttamente esclusa); `RETURNING` id catturati per rollback. Il selettore si accende
al **reload** (analytics v7.53 legge `e1rmPerExercise` dal cloud ora popolato). `node --check` workout.js OK.
Bump asset-version 7.53→7.54. **Rollback backfill** (se servisse): `update sessions set
e1rm_per_exercise='{}'::jsonb, max_e1rm=0 where id in (22 id `live_end_*` nel log di sessione)`.

**Analytics coach — e1RM per-alzata reale (v7.53, 2026-12-04)** — DEPLOYATO (commit `8909973`;
verifica live `curl …/sw.js` = `v7.53`). **Nuova direzione ECC scelta dal coach = correttezza/UX
analytics**, partendo dalla sua domanda #1 ("e1RM ma su quale esercizio?"). Audit onesto di persona
(2 Explore su `analytics.js`/`workout.js`): la card/trend **"e1RM Max"** usava `s.maxE1rm` = **miglior
e1RM tra TUTTI gli esercizi della seduta** (`workout.js:1299`) → mischia alzate diverse settimana per
settimana, come trend di forza non significa nulla; lo stesso `maxE1rm` ambiguo alimentava anche l'asse
**"Forza Max"** del radar e la **linea del Peaking** (da cui il tratto piatto a 0 nelle settimane di sola
ipertrofia). **Scoperta chiave**: il problema era **già risolto bene** nella vista atleta
*"I miei progressi"* (`renderAthProgressi`, selettore con default sull'alzata più allenata, "Tutti",
persistenza) → **portato lo stesso pattern nella vista coach, non reinventato**. Scope scelto dal coach =
**completo e coerente** (un selettore guida i 3 grafici). **Fix**: (1) nuovo helper condiviso
`pickE1rmLift(sessions, savedValue)→{lift, allExNames}` in `analytics.js` (+ accessor `e1rmOf(s, lift)`),
che **dedup-lica** la logica prima duplicata in `renderAthProgressi`; (2) selettore `#an-e1rm-lift` nel
pannello coach, chiave localStorage **per-atleta** `coachOS_an_e1rm_lift_<athId>` (athId bacato
nell'handler → niente dipendenza da `window.appState`), `onchange`→`renderAnalytics()`; (3) spark card
e1RM legge `e1rmOf(s,liftSel)` + label col nome alzata (`e1RM — <lift>` / `e1RM Max (misti)`), headline =
ultimo valore reale (niente "0" se l'alzata non è stata allenata l'ultima settimana); (4) radar "Forza
Max" = forza sull'alzata scelta vs il suo picco storico; (5) linea Peaking = e1RM dell'alzata scelta con
**`null` + `spanGaps:true`** (buchi invece di zeri), badge che legge gli ultimi due e1RM **non-null**.
**Verifica Chromium reale** (fixture Squat 6 sedute / Panca 3 / W3 senza Squat, import ES module, vero
`renderAnalytics`): default=Squat, selettore con "Tutti"+2 alzate, cambio alzata aggiorna spark+radar+
Peaking, W3=buco nella linea, headline Panca=66 (ultimo reale, non 0), "Tutti" ripristina il vecchio
`maxE1rm`, atleta senza dati→selettore vuoto senza crash; `node --check` OK; **0 errori/0 warning**
console; screenshot a regressione estetica 0. **Gate `/code-review high`**: 1 finding reale = nome alzata
non-escaped nell'`innerHTML` della spark card (stessa classe XSS blindata in v7.46) → **corretto** con
`escHtml(liftSel)` (le `<option>` già escapavano; le label Chart.js sono su canvas → sicure). Nessun
tocco a DB/cloud/RLS → e2e RLS non necessario. Bump asset-version 7.52→7.53 (sw.js + index.html).
**Prossimi round possibili** (stessa direzione analytics, già discussi col coach): **radar onesto**
("vs picco storico" senza 2° poligono visibile; normalizzazione mista degli assi); **insight affidabili**
(verifica allarme Monotonia 6.31 implausibile sui dati reali; soglie anti-falso-allarme; sbloccare ACWR
Campo); **badge Peaking dalla fase programmata reale** (`s.phase`) invece che ricalcolata dai delta volume.
Piano: `~/.claude/plans/buonasera-claude-avrei-bisogno-declarative-origami.md`.

**Refactor/dedup — Round 2: `sendChatMessage` unifica i 5 invii chat ottimistici (v7.52, 2026-12-04)** —
DEPLOYATO (commit `db6c77a`; auto-deploy non scattato → fallback `create_deployment` `dpl_DNFq…`
production; live `coach-os-lime.vercel.app/sw.js` = `v7.52` + `sendChatMessage` presente in `utils.js`
live, verificati via curl). Scope scelto dal coach = **Messaggi** (opzione "consigliata", rischio più
basso). **Audit onesto verificato di persona** (2 Explore): i 5 siti di invio messaggio condividono la
**coda** ottimistica (build msg `crypto.randomUUID()`+`_synced:false` → push in `DB.messages[athId]` →
`saveDB` → `upsert(messageCloudRow)` → on-success `_synced=true`+`saveDB`), differendo solo su
`from_type`, `read_at` condizionale, campi media, wording toast, `persist`, `updateMsgBadge`. **Escluso
onestamente** `saveAnnotations` (outlier reale: `.insert().select().single()` con id **server-assegnato**,
non ottimistico, campo `annotations` → forzarlo sarebbe gold-plating). **Fix**: nuovo `export
sendChatMessage(athId, {from_type, content, read_at, media_url, media_type, persist=true, onError})` in
`utils.js` = **gemello single-item di `reconcilePending`** (parte ottimistica sincrona → ritorno sincrono
del `msg`; coda cloud in `.then/.catch` in background). I 5 siti (`_doNudge`, `sendMessageCoach`,
`sendMessageAthleta`, `onFormCheckPick` in app.js; riepilogo `_saveAndSend` in workout.js) diventano
call-site sottili; i side-effect di contesto (render coach vs atleta, push notification, toast successo,
`updateMsgBadge`, `input.disabled`) **restano nei caller**, il toast d'errore passa via `onError`.
`persist:false` preserva il quirk storico del nudge (non salva in locale; entrambi i caller `nudgeAthlete`/
`nudgeSilent` fanno `await saveDB()` dopo). Import `messageCloudRow` rimosso da app.js (ora inutilizzato;
resta in workout.js per i reconcile). **Onestà sulle differenze introdotte** (NON byte-identico al 100%
come il Round 1, ma rischio ~zero): (1) `console.error` aggiunto dove gli errori erano inghiottiti → il
riepilogo fine-allenamento **smette di essere un silent-failure**; (2) push/toast girano ottimisticamente
invece che dopo l'`await` dell'upsert (la push è indipendente dall'esito; `reconcileUnsyncedMessages`
resta la rete di sicurezza). **Verifica Chromium reale** (metodo Round 1 — client Supabase **stubbato** per
catturare table+rows): funzione = la NUOVA via `.toString()`, `DB` del modulo = stessa istanza via
`import('./state.js')`; **successo** atleta → msg con id UUID+`_synced:false`, in `DB.messages`, riga
`messages` con 5 colonne `messageCloudRow` senza `_synced`, `saveDB`×1 pre-upsert, on-resolve `_synced→true`
+`saveDB`×2; **media+read_at** coach → riga 8 colonne; **atleta** → riga senza `read_at`; **errore** stub →
`onError` invocato (toast), `_synced` resta `false`, `console.error` emesso; **persist:false** → `saveDB`
NON chiamato, msg comunque in DB+upsertato; **offline** (no client) → msg in DB, nessun upsert, nessun
crash; **idempotenza** UUID. `node --check` OK su utils/app/workout/sw; **0 errori console** a parte lo
`console.error` atteso dell'errore stubbato. Gate `/code-review high`: **tutti i candidati REFUTED in modo
costruibile** (metodologia recall-biased sovra-emessa → verificati di persona: "data-loss window" falso
perché `saveDB` schedula via `setTimeout` — l'`await` non ha mai atteso la scrittura — e il nuovo codice
salva *prima* del render invece che dopo; `updateMsgBadge` ancora presente; `_synced` non usato nel render
chat → nessun flash). **e2e JWT reale valutato ridondante** (come Round 1): non cambia *cosa* si scrive
(`messageCloudRow` immutato), né tabella né RLS `*_messages` (validata in v7.42). Nessuna migrazione, nessun
tocco cloud/RLS. Net −50 righe di copia-incolla negli hot-path → 1 helper (+44) + call-site sottili. Bump
asset-version 7.51→7.52 (sw.js + index.html). Piano: `~/.claude/plans/zany-cuddling-hickey.md`.
**Prossimo round refactor possibile**: dedup upsert **sessioni** (`saveSess` + `endWorkout`×2 via gemello
`syncRow` — tocca gli hot-path del salvataggio sessione, serve flag status/onError) — oppure far
riscegliere direzione al coach.

**Refactor/dedup — Round 1: `reconcilePending` unifica i 3 reconcile* offline (v7.51, 2026-12-02)** —
DEPLOYATO (commit `27763bd`; auto-deploy non scattato → fallback `create_deployment` `dpl_MNim…`
production; live `coach-os-lime.vercel.app/sw.js` = `v7.51` + `reconcilePending` presente in `utils.js`
live, verificati via curl). **Prima direzione dopo l'accessibilità**: il coach ha scelto refactor/dedup;
scope deciso insieme = **solo i 3 reconcile*** (le upsert a singolo item duplicate in `app.js` —
`saveSess`/`endWorkout`, `_doNudge`/`sendMessage*` — restano fuori perché toccano gli hot-path del
salvataggio live → eventuale round 2). **Onestà sul claim**: il PROGRESS diceva "~75% identici" →
verificato di persona = ~55% (condividono lo **scheletro** guard→collect→upsert→on-error→on-success, ma
**differiscono** su collezione pending — array `DB.sessions` / oggetto `DB.messages{}` / stash
localStorage wellness — e persistenza). **Fix**: nuovo `export reconcilePending({ table, collect, toRow,
onEach, after, showStatus })` in `utils.js`; le 3 funzioni diventano call-site sottili con **closure**
(ogni modulo mantiene accesso ai propri privati, es. `_readPendingWellness` resta privato in
`wellness.js`). Scelta chiave: **tutte** le transizioni status (`saving`/`cloud`/`error`) owned
dall'helper via `showStatus` → messages resta senza status (`showStatus:false`, comportamento
preservato), eliminati i guard ridondanti `typeof updateCloudStatus==='function'`. Firma pubblica
invariata (event listener in `main.js:231-238`: hydration + `online` + `visibilitychange`). Net −12
righe nei moduli, +28 in utils (helper+doc). **Verifica Chromium reale** (moduli caricati verificati
`NEW` via `.toString()`, `DB` del modulo ottenuto con `import('./state.js')` = stessa istanza, client
Supabase **stubbato** per catturare table+rows): **sessions** success → upsert `sessions` con 24 colonne
`sessionCloudRow` senza `_synced`, `athlete_id`/`srpe` mappati, `_synced→true`, `saveDB`×1, status
`saving→cloud`; **messages** → 5 colonne, `_synced→true`, `saveDB`+`updateMsgBadge`×1, **statusLog
vuoto**; **wellness** → apply su `DB.wellnessByAthlete` + stash→`{}`, `saving→cloud`; **error path** ×3 →
status `error` (sess/well), nessuno (msg), tag console corretti, stash wellness **KEPT** + DB non
applicato (apply+clear solo on-success); **idempotenza** → 2° giro senza pending = 0 upsert. `node
--check` OK su utils/workout/wellness/sw; **0 errori/0 warning** console. Gate `/code-review high`
(metodologia recall-biased sul diff di 66 righe): **nessun finding**. L'e2e JWT reale è stato **valutato
ridondante** (il refactor non cambia *cosa* si scrive né la RLS: stessa `from().upsert(rows)`, mapper
`*CloudRow` immutati; i test pilotano le reconcile reali). Nessuna migrazione, nessuna RLS. Bump
asset-version 7.50→7.51 (sw.js + index.html). **Prossimo round refactor possibile**: dedup upsert a
singolo item in `app.js` (sessioni ×2 + messaggi ×4) — oppure far riscegliere direzione al coach.

**Accessibilità — Round 4: contrasto colori AA/3:1 (v7.50, 2026-12-02)** — DEPLOYATO
(commit `3c70806`; auto-deploy non scattato → fallback `create_deployment` `dpl_2Q1W…` production;
live `coach-os-lime.vercel.app/sw.js` = `v7.50` + `styles.css` coi nuovi token verificati via curl).
**Ultima sotto-area accessibilità** (l'unica che tocca l'estetica) → scelta dal coach "impatto
minimo". **Audit onesto di persona** (calcolo WCAG preciso in Node, non le stime del PROGRESS):
contraddetto il PROGRESS stesso → `--muted` (#8A939E) è in realtà **già AA ovunque** (5.2–6.3:1,
la stima "3.5:1" era errata) → **non toccato** (evitato gold-plating + flattening gerarchia,
`[[design-taste-preferences]]`). Veri token sotto-AA: `--dim` (3.4–4.1), `--dim2` (2.9–3.5), `--dim3`
(2.1–2.6), tutti definiti **solo in `:root`** di `styles.css` (una fonte di verità). **Vincolo
strutturale onesto**: con 4 livelli di grigio non si possono portare *tutti* a 4.5 senza fonderli in
un unico tono → `--dim` (#6B7480→**#808A96**, testo secondario leggibile) = **AA pieno** (4.6–5.6:1);
`--dim2` (#5E6873→**#6C7784**) e `--dim3` (#4C555F→**#5E6975**, micro-label mono 9-11px + separatori
decorativi) = **soglia UI/large 3:1**, mantenendo la gerarchia `muted>dim>dim2>dim3`. **Gate
`/code-review high`: nessun finding** — verificato via grep che nessun token `dim*` è usato come
`background`/`fill` (solo text-color + 2 border-left) → schiarirli **migliora** soltanto il contrasto,
zero regressioni possibili. **Verifica Chromium reale**: swatch before/after mostrato al coach per l'ok
(qui lo screenshot serve a *mostrare* il cambio, non a provare regressione-zero); valori render
computati = nuovi token; contrasti ricalcolati in-page; **0 errori/0 warning** console. Nessun tocco
cloud/RLS. Bump asset-version 7.49→7.50 (sw.js + index.html). **CHIUSA l'intera direzione
accessibilità** (Round 1-4: tastiera+focus, label `for=`, dialog+focus-trap, contrasto) → prossima
sessione ECC = **far riscegliere al coach una nuova direzione**.

**Accessibilità — Round 3: modali come `dialog` + focus-trap + Esc (v7.49, 2026-12-02)** — DEPLOYATO
(commit `8500f3b`; auto-deploy non scattato → fallback `create_deployment` `dpl_9Ttg…` production;
live `coach-os-lime.vercel.app/sw.js` = `v7.49` verificato via curl). Sotto-area scelta dal coach
per il Round 3 (dopo tastiera+focus v7.47 e `label for=` v7.48). Problema reale verificato in
sorgente: i **~21 modali `.mo`** non avevano **nessuna** semantica dialog né gestione focus —
niente `role`/`aria-modal`, **nessun handler `Escape`** (grep su tutti i `.js` = 0), nessun
focus-trap, nessun ripristino del focus. **Punto d'innesto unico**: tutti i `.mo` passano dalle
due funzioni `openMo`/`closeMo` (`utils.js:46-47`) → tutta la logica centralizzata lì + un solo
listener globale (schema idempotente di `initA11yControls`). **Fix**: (1) `openMo` dota il modale
(idempotente) di `role="dialog"`+`aria-modal="true"`+nome accessibile letto dal `.mo-t` escludendo
il `✕` (via `aria-label`, perché il ✕ vive dentro `.mo-t` e inquinerebbe `aria-labelledby`), salva
l'apritore (`_moOpener` Map) e sposta il focus sul **primo campo** (non il ✕); `closeMo` ripristina
il focus all'apritore. (2) Nuovo `initModalA11y()` (export, chiamato in `main.js` su
`DOMContentLoaded` accanto a `initA11yControls`): un solo `keydown` globale → **Esc** chiude il
modale in cima, **Tab/Shift+Tab** confinati con wrap bidirezionale. (3) `mo-confirm` (la conferma
distruttiva reale, usata da `showConfirm`) → `role="alertdialog"`+`aria-describedby` statici in
`index.html`. **Onestà**: `custom-confirm-modal` (`index.html:114`) è **codice morto** (nessun JS lo
apre) → NON "fixato" (sarebbe gold-plating), corretta solo la conferma reale. **Bug reale colto dal
gate `/code-review high`**: l'handler Esc chiamava `closeMo(id)` alla cieca → su `mo-video`
nascondeva il modale ma l'**iframe YouTube continuava a suonare** (e `closeAnnotator` saltava il
cleanup listener). Fix al giusto livello: Esc **clicca il `✕`** del modale (che porta già il closer
specifico: `closeVideoModal` azzera `iframe.src`, `closeAnnotator` pulisce), fallback a `closeMo`.
**Verifica Chromium reale**: `node --check` OK; 21 modali con `role`/`aria-modal`/nome corretti;
`mo-confirm` resta `alertdialog`; focus entra nel primo campo e torna all'apritore; **Esc** chiude
via ✕ (`xClicked=true`) + ripristino focus; **Tab** sull'ultimo→primo e **Shift+Tab** primo→ultimo;
screenshot modale = regressione estetica 0 (ARIA non rende nulla → rispetta
`[[design-taste-preferences]]`); **0 errori/0 warning** console. Nessun tocco cloud/RLS, nessuna
migrazione. Bump asset-version 7.48→7.49 (sw.js + index.html). **Chiusa la direzione accessibilità**
tranne 1 sotto-area: **contrasto `--dim` (#6B7480 ≈ 2.9:1) / `--muted` (#8A939E ≈ 3.5:1)**, sotto
WCAG AA ma **tocca i colori su 280-400 elementi** → è una decisione di design (riproporre al coach a
impatto minimo, `[[design-taste-preferences]]`).

**Accessibilità — Round 2: label `for=` sugli input (v7.48, 2026-12-02)** — DEPLOYATO.
Sotto-area scelta dal coach per il Round 2 (dopo tastiera+focus di v7.47). Problema reale: **1 sola
`<label>` su ~136 aveva `for=`** — tutte le altre erano *sorelle* dell'input (non lo avvolgono) →
lo screen reader non associava etichetta↔campo. Gli input avevano già `id` → bastava aggiungere
`for="<id>"`. **Zero impatto visivo** (`for=` non rende nulla → rispetta `[[design-taste-preferences]]`).
**Fix**: `index.html` 99 label collegate (98 `class="fl"` + 3 login/admin `lbl-*`→`input-*`); `app.js`
7 label del modale Progressione (`for="p-…-${w}"`, id dinamici per settimana); `wellness.js` 3 label
del modale Infortunio (`inj-vas`/`inj-type`/`inj-tissue`). Da **1** `for=` → **102** totali.
**Escluse** correttamente le 4 label che precedono un `<div>` di sola visualizzazione (Note atleta,
Variazioni, Giorni allenamento, sRPE `pw-srpe-val`) + quelle che già avvolgono una checkbox
(associazione implicita: `ed-day`, consensi). Applicato via trasformazione basata su **adiacenza
reale** (label → primo elemento successivo con `id`) — non regex per-riga, che avrebbe perso i 7 casi
multi-label (es. `ms-date`/`ms-week` su righe con 2 campi). **Verifica Chromium reale**: `node --check`
app.js+wellness.js OK; **102** `label[for]`, **0 orfani**, ogni id **unico** nel documento,
`label.control===input` sul campione (same-line/next-line/login); click label visibile → focus input;
**0 errori/0 warning** console; screenshot login **regressione estetica = 0**. Gate `/code-review high`:
**nessun finding** (nessun selettore CSS `[for]` né JS che legga `htmlFor` → zero effetti collaterali).
Nessun tocco cloud/RLS. Bump asset-version 7.47→7.48 (sw.js + index.html). **Prossime sotto-aree
accessibilità** (far riscegliere al coach): `aria-modal="true"`+`role="dialog"`+focus-trap sui ~20
modali/bottom-sheet (zero visivo, JS medio); contrasto `--dim` (#6B7480 ≈ 2.9:1, **tocca i colori** →
decisione di design, proporre impatto minimo).

**Accessibilità — Round 1: navigazione da tastiera + focus + skip-link (v7.47, 2026-12-01)** —
DEPLOYATO. Seconda direzione ECC dopo la sicurezza (v7.46): il coach ha scelto **accessibilità** e,
al suo interno, l'ampiezza **"solo tastiera + focus"** (le altre sotto-aree restano prossime
sezioni). Problema reale verificato in sorgente (non solo da agent): **39 controlli `div/span/li`
con `onclick`** (switch lingua login `index.html:132/134`, wellness pills `.w-pill`, bottom-bar
`.bb-item`) senza `role`/`tabindex`/gestione tastiera → non raggiungibili né attivabili da tastiera.
Vincolo coach (`[[design-taste-preferences]]`): **zero alterazioni estetiche** → niente conversione
`div→button` (cambierebbe il rendering), niente colori; solo ARIA/tabindex + stili che compaiono
**solo** col focus da tastiera (`:focus-visible`). **Fix**: nuova `initA11yControls()` in `utils.js`
(tagga i `[onclick]` non-nativi con `role="button"`+`tabindex="0"`, idempotente, + **un solo**
listener `keydown` delegato: Enter/Space → `.click()`, Space con `preventDefault` anti-scroll;
controlla `e.target` direttamente — niente `closest()` che avrebbe causato doppio-fire su controlli
nativi annidati, bug colto dal gate `/code-review`). Init **disaccoppiata dal boot** su
`DOMContentLoaded` (`main.js`), non dipende da initApp/Supabase (i controlli statici esistono a DOM
pronto — scoperto perché `await initApp()` è fuori dal `try` e in locale senza Supabase appende il
`finally`). CSS (`styles.css`): regola `:focus-visible` globale (anello `--accent`, solo tastiera) +
`.skip-link` (fuori schermo finché non riceve focus); `index.html`: skip-link + `id="main"`+
`tabindex="-1"` sul landmark `<main>`. **Verifica Chromium reale** (server statico locale):
`node --check` OK; 39/39 controlli taggati; Invio su "EN" cambia lingua, Spazio su "IT" attiva e
**non scrolla**; skip-link `left −9999px→0` al focus; col **mouse** `matches(':focus-visible')=false`
e `outline-style:none` (**regressione estetica = 0**), da tastiera l'anello compare; **0 errori/0
warning** console; screenshot login invariato. Gate `/code-review high`: 1 bug reale (doppio-fire
`closest`) corretto, resto refutato. Nessun tocco cloud/RLS. Bump asset-version 7.46→7.47 (sw.js +
index.html). **Prossime sezioni accessibilità**: label `for=` (solo 1/136 collegata), `aria-modal`+
focus-trap sui ~20 modali, contrasto `--dim` (#6B7480 ≈ 2.9:1, tocca i colori → decisione design).

**Hardening sicurezza + errori silenziati — primo giro col plugin ECC (v7.46, 2026-12-01)** —
DEPLOYATO insieme a v7.45 (bundle unico; ok coach). Prima applicazione del plugin **Everything
Claude Code (ECC)**, appena installato: direzione scelta dal coach = sicurezza + errori silenziati.
Motore dell'audit = agent ECC `security-reviewer` + `silent-failure-hunter` (in parallelo su JS
client + index.html), poi triage onesto (veri vs falsi positivi, come da `[[audit-verify-deploy-workflow]]`)
e `/code-review high` come gate pre-deploy. **Sicurezza (XSS, riuso `escHtml`)**: (1) `team.js:92`
`e.message` non-escaped in innerHTML (HIGH, l'unico vero XSS); (2) archivio mesocicli in `app.js`
(`openMesocycleArchive`) — `s.name`, `m.meso`, `m.phase`, `m.coachNote`, `m.objective`, `ex.rir` e i
token di `progStr` (`v.set/rep/kg`, quest'ultimo trovato dal gate `/code-review`) — dati coach in vista
coach-only, MED; (3) `analytics.js` helper `fmtVal` unit free-text del Tap Test. **Errori silenziati /
onestà feedback**: `saveDB` non mostra "Salvato ✓" se localforage fallisce; `saveAthleteEdits` e
`eseguiCancellazioneRealeAtleta` → toast onesto se il cloud fallisce (niente falso successo); `saveSess`
outer catch con feedback + `_synced=false`; Chart.js caricato da CDN giù → toast onesto **guardato**
(once-per-sessione, no spam) in `analytics.js` + `nutrition.js` al posto di `.catch(()=>{})`; `submitFB`
anthropo_history isolato in try/catch (non sopprime più il toast di successo); `read_at` ×2 con `.catch`;
`badges.js` catch non più muto; atleta bloccato su login ora avvisato (`auth.js:545`). **Falsi positivi
scartati** (non inventare fix su codice corretto): `select('*')` coach su RLS by-design, semantica
Supabase `error undefined = successo`, fire-and-forget by-design, `toast()` è DOM-safe (ritorna se manca
`#toast`), audio/localStorage catch deliberati. **Nessuna migrazione, nessuna nuova scrittura cloud/RLS**
(solo escaping + feedback). **Verifica**: `node --check` OK su tutti i file; app in Chromium reale 0 errori
console; XSS neutralizzato end-to-end (payload `<img onerror>` → testo, 0 nodi `<img>` creati, provato via
import ES module di `escHtml`). **Workflow**: da ora `/code-review` è gate fisso pre-deploy e `ecc:e2e-runner`
per ogni tocco cloud (`[[audit-verify-deploy-workflow]]`). Bump asset-version 7.45→7.46 (sw.js + index.html).

**Rifinitura analytics — metriche nel tempo: LSI datato + asse Forza reattivo (v7.45, 2026-10-31)** —
DEPLOYATO il 2026-12-01 nel bundle v7.46 (prima era "attende ok coach"). Round successivo a v7.44 nella stessa direzione "rifinitura
calcoli analytics". Audit onesto (1 Explore → 10 candidati) + scelta del coach del cluster **"Metriche
nel tempo"**: due KPI che restavano "incastrati" su un vecchio dato invece di riflettere lo stato
attuale. **(1) LSI point-in-time** (`analytics.js` card ~`:382` + asse radar ~`:730`): usava l'ultima
seduta unilaterale senza dire *quando* → un'asimmetria acuta di mesi fa restava "RED FLAG CLINICA" per
sempre. Fix scelto dal coach = **data + staleness** (niente media/mediana che mascheri un deficit reale):
costante `_LSI_STALE_DAYS=21`, chip età "· N gg/sett. fa" nell'header card, e se il dato è stale →
framing neutro `var(--muted)` "Da riverificare · dato di X fa" al posto del colore clinico, + label asse
radar `LSI (vecchio)`. Helper `_lsiAgeLabel` **locale** ad analytics.js (NB: i moduli sono ES module con
importmap — `workout.js` non esporta `_daysAgoLabel`/`_todayISO`, quindi riuso cross-module impossibile →
mini-helper duplicato autocontenuto). **(2) Asse "Forza" del radar** (`analytics.js:~718`): prendeva
`sess[sess.length-1]` alla cieca → se l'ultima seduta era ipertrofia (reps>6 → `maxE1rm=0`) l'asse Forza
crollava a 0% su un atleta forte. Fix: `lastStrengthSess = [...sess].reverse().find(s=>s.maxE1rm>0)` (e
`lastVolSess` per il lavoro), con flag `hasStrength` → se nessuna seduta ha mai e1RM>0 (atleta puramente
ipertrofico) label `Forza (n/d)` (stesso pattern HRV v7.44). Nessuna migrazione, tutto aritmetico/
presentazionale in `renderAnalytics`. **Verifica**: `node --check` OK; prova numerica Node (staleness ai
bordi 21/22 gg, Forza vecchio-bug 0% vs nuovo 91.7%); **e2e Chromium reale** col vero `renderAnalytics`
(fixture via import ES module, `ensureChartJs` awaited, `DB.athletes`): Scenario A (LSI 40gg + ultima
ipertrofia) → card "Da riverificare · 6 sett. fa", niente RED FLAG, asse Forza **92%** (=110/120 ultima
valida, NON 0%), label `LSI (vecchio)`; Scenario B (LSI 5gg + mai e1RM) → "Simmetria Ottimale" + chip "5
gg fa", label `Forza (n/d)`; 0 errori console. Bump asset-version 7.44→7.45 (sw.js + index.html).

**Rifinitura analytics — sRPE da durata reale + onestà del dato (v7.44, 2026-10-31)** —
DEPLOYATO (commit `efc9a4a`; auto-deploy non scattato → fallback `create_deployment`
`dpl_6sSE…`; live `coach-os-lime.vercel.app/sw.js` = `v7.44` verificato via curl). Round successivo a v7.43
nella direzione "rifinitura calcoli analytics" scelta dal coach. Audit onesto (2 Explore) con
claim **verificati di persona**: scartati i falsi positivi (Efficiency Index che esclude settimane
con un solo KPI = matematicamente necessario, già confermato v7.43; guard Monotonia `2.5` con σ≈0 =
scelta deliberata v7.43; euristica VBT `kg≤2.5` = ragionevole). Scope approvato "sRPE + onestà
dato". **(1) Vero bug di calcolo**: in Focus Mode il ramo "Fine Allenamento" (`_saveAndSend`,
`workout.js:3109`) calcolava `sRPE = _rpe * 60` (60 min FISSI), mentre l'altro ramo (`submitFB`,
`app.js`) usa la durata reale dal form → sRPE sistematicamente sbagliato, che corrompe a valle ACWR
"campo", Monotonia/Strain di Foster ed Efficiency Index. Fix: catturo `const _durMin =
_focusElapsedMin()` in cima a `endWorkout()` **prima** di `_focusTimerStop(true)` (riga 2939, che
azzera `LK_FOCUS_TS`), poi `sRPE: _rpe * (_durMin || 60)` — `_focusElapsedMin()` (minuti reali dal
timer durata totale) già esisteva ed era già usato per il prefill di `pw-dur`. Fallback 60 solo se
il timer non è mai partito (mai peggio di oggi). Non retroattivo, nessuna migrazione. **(2) Onestà
radar HRV**: l'asse HRV mostrava 100% quando non c'era alcun dato (baseline fallback 65ms +
`currHRV = DB.wellness.hrv || hrvBaseline` → 65/65=100%). Ora `hasHrv = hrvTrend.length>0 ||
DB.wellness.hrv>0`; se falso → `scoreHRV = 0` e label asse `HRV (n/d)`. **(3) Scatter HRV**: sotto
10 sessioni valide la card spariva muta → ora resta visibile con empty-state onesto ("Servono
almeno 10 sessioni… ne hai N", nuovo `#hrv-perf-empty` in index.html, canvas nascosto + chart
distrutto). Corretto anche commento stale ("3 sessioni"→10). **Verifica locale**: `node --check` OK
su workout/analytics/sw; app caricata in Chromium reale = 0 errori console; sRPE verificato
numericamente col vero timestamp (45 min reali → sRPE 360, NON 480; timer assente → fallback 60 →
480); nuovi nodi DOM presenti. **E2E loggato completo** (`[[supabase-rls-e2e-technique]]`): atleta
JWT reale (signUp autoconfirm) + fixture `atleti` via SQL collegata all'uid → eseguito il VERO
`endWorkout()`/`_saveAndSend` con timer durata totale a 50 min, RPE 8, 4 stelle → riga cloud
`sessions.srpe = 400` (= 8 × 50 min reali, NON 8×60=480), passando per la RLS `athlete_own_sessions`;
0 errori console; cleanup SQL completo (sessions+atleti+auth.users = 0 residui). Bump asset-version
7.43→7.44 (sw.js + index.html).

**Correttezza analytics — Monotonia di Foster "standard" (v7.43, 2026-10-31)** — DEPLOYATO.
Nuovo giro di audit onesto a 360° (3 Explore agent → claim verificati di persona). La direzione
"robustezza dati offline" è chiusa (round 1-5), quindi ho fatto scegliere al coach una nuova
direzione: **rifiniture calcoli analytics** (le statistiche sono il differenziatore). Verifica
rigorosa riga-per-riga → **quasi tutti i "bug di calcolo" segnalati erano falsi positivi**:
ACWR `slice(3)` salta correttamente il warm-up (guard `min(3,len-1)` sensato); regressione HRV
non divide mai per zero (gate `n≥10`, `denom` protetto); LSI esclude già la gamba singola via
`find(e1rmDom>0 && e1rmNDom>0)`; Efficiency Index esclude giustamente le settimane non calcolabili.
Non ho inventato fix su codice corretto. **Unica issue reale (metodologica, decisa col coach)**:
l'Indice di Monotonia di Foster (`analytics.js:484+`) era calcolato **solo sulle sedute** con
`sRPE>0`, escludendo i giorni di riposo → σ crollava, monotonia gonfiata, falso "ALLERTA Monotonia
Eccessiva" su programmi normali (3×/sett costante → clamp fisso 3.0). **Fix (Foster validato)**:
carichi **giornalieri** sull'intera settimana di 7 giorni, riposi = 0 UA (`dayLoadMap` per `s.date`,
`nDays = max(7, giorni-con-carico)`, padding con zeri, guard σ≈0 → 2.5 finito). Verificato
numericamente: 3×/sett costante ora **0.87** (ottimale) vs vecchio **3.0** (falso allarme);
settimana variata 0.99 vs 2.53; 7/7 identico 2.5 (alto ma finito). `strain = sumLoad × monotony`
invariato come semantica. Nessuna migrazione, nessuna colonna nuova: refactor aritmetico
autocontenuto in `renderAnalytics`. Bump asset-version 7.42→7.43 (sw.js + index.html).

**Robustezza offline — round 5: reconcile messaggi + per-esercizio durabile (v7.42, 2026-10-31)** —
DEPLOYATO. Nuovo audit onesto a 360° (3 Explore agent → claim verificati di persona; scartati falsi
positivi: `renderNutritionCoach` orfana de-enfatizzata di proposito, `readinessScore` radar=0
cosmetico, "messaggi salvati comunque in errore" falso perché i send fanno `return`). Direzione
scelta dal coach: **robustezza offline**. Due buchi della stessa classe dei round 1-3. **(1)
Messaggi senza reconcile**: ogni messaggio creato offline ora ha id `crypto.randomUUID()` + flag
`_synced` e viene risincronizzato da nuova `reconcileUnsyncedMessages()` (clone di
`reconcileUnsyncedSessions`, in `workout.js`) all'hydration/`online`/foreground. Nuovo
`messageCloudRow` (`utils.js`) esclude `_synced`; 5 siti di invio unificati al pattern ottimistico
(`sendMessageCoach`/`sendMessageAthleta`/`_doNudge`/`onFormCheckPick`/riepilogo `_saveAndSend`).
Upsert per id UUID = idempotente, realtime rimatcha per id → nessun duplicato. **(2) Dati
per-esercizio persi nel ramo offline di fine allenamento**: `submitFB` (`app.js`) + ramo "skip"
(`workout.js`) ora portano `donePerExercise`/`setsPerExercise`/`e1rmPerExercise` nel `sessObj`
**locale** (non solo nell'upsert cloud) → `sessionCloudRow` del reconcile li rispedisce pieni invece
che vuoti (il path Focus `_saveAndSend` era già corretto). **Nessuna migrazione** (id messaggio già
UUID, colonne per-esercizio esistenti). Verifica Chromium reale: reconcile messaggi idempotente
(`_synced` false→true, `messageCloudRow` senza `_synced`, 2° giro 0 pending, no duplicati); vero
`submitFB` offline → vero `reconcileUnsyncedSessions` rispedisce per-esercizio pieno (105×8, serie 2
105×7); colonne `messages` confermate via `information_schema` (no PGRST204); 0 errori console.
Commit `bf3d8d7`.

**Loop atleta — "Ultima volta" + storico per-set (v7.41, 2026-10-30)** — DEPLOYATO.
Riferimento sovraccarico progressivo preso dal cloud: (1) **"Ultima volta" inline** sotto
la riga serie×reps della card (anteprima+Focus) con freccia ↑/↓/= vs il carico di oggi, da
`DB.sessions[].donePerExercise[nome]` (top set, durabile da v7.31) — helper `_lastTimeFor` +
`_daysAgoLabel`. (2) **Storico per-set** nel modale di log (colonna "Previous" di Hevy):
aprendo una serie vedi cosa hai fatto in *quella* serie la volta scorsa + tap "usa" per
pre-compilare — nuova colonna `sessions.sets_per_exercise jsonb`, helper `_lastTimeSetsFor`,
accumulo `setsPerExercise` in `updateLiveTotals`, fallback al top set per serie oltre il numero
della volta scorsa. Entrambi non retroattivi. Commit `670b1e9`.

**Focus Mode — superserie come "pagina-giro" (v7.40, 2026-10-30)** — DEPLOYATO.
Il gruppo superset diventa **una sola pagina Focus** con esercizi impilati, header "↳ SUPERSET A
· N giri" e un unico timer di recupero a fine giro. Wrapper `.ax-group` come unità-pagina,
trasparente in anteprima (riuso massimo: pallini/`_focusCardDone`/resume invariati). Elementi
superset resi **viola** (`--purple`, come editor coach) + **connettore a catena** (pastiglia
viola con icona link) tra membri consecutivi in Focus. Tutto CSS puro + `loadLive`/`_focusCards`.

**Estetica coach — redesign pannello-per-pannello "console dati raffinata" (v7.36→v7.39)**
Il profilo coach era rimasto sugli stili base (carte piatte, monospace ovunque) mentre l'atleta
ha il design system "v4"; i token v4 sono già globali in `:root` → riusabili scoped sul coach.
Deployati in sequenza: **Dashboard** (v7.36), **Lista atleti** (v7.37), **Nav chrome
sidebar+topbar** (v7.38), **Editor schede** (v7.39). Ricetta: carte profonde (sheen+`--e1`+
`--sh-card`), accento arancione + semantica (verde/ambra/corallo), focus ring arancione, motion
a cascata `ax-in` (gated `prefers-reduced-motion`), border-left colorato per tipo/rischio
preservato. Niente glow "da IA" (bordi netti). **Follow-up** (stesso sistema): Storico, Macro,
Calendario, Messaggi, Progressione, Panoramica atleta, Team/Branding.

**Triage coach — readiness visibile + trend + feedback atleta (v7.34, v7.35, 2026-10-26)** —
DEPLOYATO. (1) Banner readiness dell'atleta nel cruscotto + chip readiness per-atleta nel
cockpit (soglie ≥75 green/≥50 amber/<50 coral); `_reloadWellness` a focus/online (la tabella
`wellness` non ha realtime). (2) Sparkline trend readiness 30gg (`wellnessHistByAthlete`, SVG a
mano, nessuna query nuova), ultimo feedback atleta nel cruscotto (`_renderFeedbackCard`, badge
risposto/da-rispondere), inattività specifica (nomi+giorni). Commit `3a940f6`.

**Dati durabili — 3 round (v7.31, v7.32, v7.33, 2026-10-25/26)** — **tutti e 3 DEPLOYATI**
(v7.33 era marcato "attende ok coach" ma è già in prod: committato `0c74602`, presente in HEAD
e incluso nel bundle live v7.42 di cui è antenato; migrazione `wellness.cns_score` già applicata).
Stessa classe di bug chiusa 3 volte: dati calcolati/salvati solo in locale, persi su nuovo device
e invisibili al coach. **Round 1 (v7.31)**: `donePerExercise` durabile (colonna
`sessions.done_per_exercise`), **badge** durabili (`atleti.badges`, merge local+cloud tiene la
data più vecchia), flag `_synced` + `reconcileUnsyncedSessions`. **Round 2 (v7.32)**:
`e1rmPerExercise` durabile (`sessions.e1rm_per_exercise`), **infortuni** durabili
(`atleti.injuries` + `rebuildInjuriesFromAthletes` idempotente). **Round 3 (v7.33)**: quick
wellness check-in ora scrive su cloud (`quickWellnessSubmit` → `saveWellnessCloud`),
`reconcileUnsyncedWellness` (stash `coachOS_pending_wellness` → retry a online/foreground/
hydration), `cns_score` durabile. **VERIFICATO e2e il 2026-10-31** (Chromium reale, atleta JWT
reale signUp autoconfirm, cleanup SQL): (1) check-in rapido online → riga `wellness` con
`readiness_score` reale = valore del ring (100, non il default 80) e sleep/sore/motiv
round-trip; (2) `cns_score` round-trip pulito (upsert 42 → riletto 42, nessun `PGRST204`);
(3) idempotenza (upsert ripetuto stesso id/giorno = 1 riga); (4) offline (client staccato) →
dato in `coachOS_pending_wellness` (readiness 81, non perso, nessuna scrittura cloud) →
`reconcileUnsyncedWellness` ri-upserta, svuota il pending, 2° giro no-op senza duplicati;
0 errori console. Nota: `cns_score` da check-in rapido è 0 **by design** (il CNS score reale
arriva solo dal Tap Test via `evaluateCnsTest`). Pattern verifica: `information_schema` +
round-trip DB non distruttivo + e2e JWT atleta reale; colonne nuove ereditano le policy RLS
già validate (`athlete_own_wellness` / `coach_full_wellness`).

**Focus Mode atleta — allenamento "un esercizio alla volta" (v7.21→v7.29, 2026-10-24/25)** —
DEPLOYATO. Vista full-screen stile TrainHeroic/Hevy sopra le card già renderizzate da
`loadLive()`: pager CSS scroll-snap (`startFocus` sposta `#lv-exs` in `#focus-stage`), pallini
progresso globali + timer durata totale, nav Indietro/Avanti (ultimo = Fine Allenamento).
Riuso totale (log/timer/e1RM/PR invariati). Iterazioni successive su richiesta coach: card
arricchita (video inline→poi rimosso, reps nei pallini, mini-grafico carichi reali
`_weeklyLoadChart` SVG), layout definito dal coach (ordine card + centratura + RIR/TUT/RPE su
una riga, valori arancioni), countdown "3-2-1·VIA" all'avvio fresco (v7.26/27), barra atleta
nascosta + font più grandi (v7.22), icona cronometro SVG + "START REST" (v7.23), pallini warm-up
rimossi + nav solo frecce SVG centrate (v7.24/28/29). Skill `mobile-native`.

**Schermata Sessione → SOLA anteprima (2026-10-25)** — NON deployato. L'anteprima pre-START
mostra solo "cosa farò" (via pallini/KPI/grafico/Fine, via RAMPING); l'allenamento vero avviene
in Focus Mode. Toggle CSS: default=anteprima nascosta, `.focus-stage …`=ripristino. Recupero
accorpato alla riga serie×reps (`· Rec m:ss`). Nodi KPI tenuti nel DOM (letti da `endWorkout`).

---

## Prossimo passo — roadmap

### ▶️ PROSSIMA SESSIONE ECC — direzione corrente = Progressione data-driven (round 1 FATTO)
> Workflow ECC attivo (`[[audit-verify-deploy-workflow]]`, `[[ecc-plugin-workflow]]`): direzioni
> tematiche una per volta. **Accessibilità CHIUSA** (v7.47-v7.50). **Refactor/dedup** round 1-2 FATTI
> (round 3 `syncRow` in pausa). **Analytics correttezza/UX**: round 1 e1RM per-alzata (v7.53) +
> "Fiducia" (v7.55) FATTI; restano disponibili **radar onesto**, **insight affidabili (Monotonia 6.31)**,
> **badge Peaking da `s.phase`** se si torna su quella direzione. **Direzione corrente scelta dal coach
> (ragionando insieme Macro vs Progressione) = Progressione data-driven**: Macro è solo etichetta/filtro;
> Progressione aveva dati reali (e1RM/done/sets) calcolati ma **mai riusati**. **Round 1 FATTO e DEPLOYATO
> (v7.63)**: motore `suggestNextLoad` (utils.js, puro, metodologia Epley/2-for-2 NSCA/doppia progressione/
> RIR↔%1RM) + banner advisory + chip confidenza nel modale Progressione coach. Il coach ha chiesto il
> **livello di confidenza** (fatto) e ha ragionato onestamente su affidabilità (direzione solida ~sempre,
> kg ±1 disco, cresce coi dati). Piano:
> `~/.claude/plans/ragioniamo-assieme-l-app-secondo-functional-wren.md`.

**Cosa fare all'apertura della prossima chat:**
1. **Far scegliere al coach** il prossimo passo (stesso motore `suggestNextLoad`, in ordine di impatto):
   **(a) R2 live atleta** — pre-compilare la casella "Prossimo carico" (oggi muta, `saveLiveNextLoad`
   workout.js:2124) col suggerimento + motivazione, così l'atleta sa che peso mettere a fine serie/sessione.
   **(b) R3 cruscotto coach** — bandierina **stallo e1RM** per-atleta nel colpo d'occhio multi-atleta
   (riusa la guardia plateau del motore). **(c) suggerimento rep/RIR** oltre al carico (es. "aggiungi 1 rep").
   **Oppure** consigliare al coach di **provarlo prima sul campo** (Andrea Leali ha storico vero) e raccogliere
   feedback sul tuning (fasce %, soglie confidenza) prima di estendere. **Oppure** cambiare direzione:
   **Macro** = programmato vs realmente eseguito; analytics radar/insight (sopra); performance/peso (app.js
   ~7200 righe). Piano d'insieme: `~/.claude/plans/continuiamo-con-la-prossima-bright-bear.md`.
2. **Motore audit** = agent ECC pertinente alla direzione (es. `ecc:code-reviewer`,
   `ecc:performance-optimizer`, `ecc:database-reviewer`) + Explore; poi **triage onesto** (veri vs
   falsi positivi, verificati di persona nel codice — vedi come il Round 4 ha scoperto che `--muted`
   era un falso positivo del PROGRESS), fix chirurgici, **verifica in Chromium reale** (0 errori
   console + prova funzionale/numerica + screenshot a regressione-zero dove l'estetica non cambia).
3. **Gate fisso pre-deploy** = `/code-review high` sul diff. Se un round tocca Supabase →
   **e2e RLS loggato** (`[[supabase-rls-e2e-technique]]`), altrimenti non necessario.
4. **Deploy solo dopo ok coach**: bump asset-version `sw.js`+`index.html`, commit (trailer
   co-author), push; **l'auto-deploy GitHub spesso NON scatta** → fallback `create_deployment`
   (production, sha di HEAD) e verifica live `curl …/sw.js` (`[[vercel-deploy-reference]]`).

> Nota contrasto (per memoria): l'EAA (voce #6 sotto) sui "~200 low-contrast" è ora in gran parte
> coperta dal Round 4 (token `--dim/--dim2/--dim3` alzati). Restano eventuali contrasti puntuali su
> colori semantici (amber/coral su sfondi scuri) se un domani serve conformità EAA piena.

### ⚖️ Follow-up legali/compliance (DA FARE PRIMA DI RIATTIVARE LA VENDITA)
> Contesto: audit legale 2026-10-05 → prima fase fix **deployata in prod (v7.06)**. Queste sono le voci **non-tecniche** rimaste, fuori dal controllo del codice. Finché non sono chiuse, i piani a pagamento restano "IN ARRIVO" e il checkout Stripe è disabilitato.
1. **P.IVA + dati fiscali** (BLOCCANTE per vendere): aprire P.IVA, poi pubblicare denominazione, indirizzo/sede, P.IVA ed eventuale REA nei footer + in `terms.html` (c'è già un placeholder "dati fiscali da inserire"). Senza, vietato vendere con continuità (D.Lgs. 70/2003 art. 7; D.P.R. 633/1972).
2. **Riattivazione vendita** (dopo P.IVA): creare i prodotti su **Stripe** e sostituire i price ID placeholder `price_XXX` in `billing.js`; riattivare i CTA (landing + modal upgrade); rimuovere i badge "IN ARRIVO"; aggiungere al checkout "rinnovo automatico, IVA inclusa, recesso 14gg".
3. **Validazione legale** (consigliata prima del go-live): far rivedere a un legale/consulente privacy `terms.html`, `privacy.html` e l'impianto **consenso art. 9** (dati salute); far validare la parte fiscale da un commercialista.
4. **Claim marketing** (continuo): mantenere la tabella comparativa landing **generica** (niente brand/prezzi di terzi non verificabili); se un domani si cita un concorrente, serve dato datato e verificabile (D.Lgs. 145/2007).
5. **Recensioni** (quando arriveranno): pubblicare solo recensioni reali e verificabili (obbligo autenticità, D.Lgs. 26/2023 — Omnibus).
6. **Accessibilità** (se cresci / EAA): rientrano i ~200 low-contrast preesistenti di `index.html` e la navigazione da tastiera (controlli `div onclick` → `button`). Non bloccante ora, obbligatorio oltre certe soglie (Dir. UE 2019/882, WCAG 2.1 AA).

Priorità per arrivare ai primi 10 coach beta (billing escluso, no P.IVA).

**Blocker (impediscono uso/vendita):**
1. **Distribuzione + prova sociale** (non-codice): reclutare 1 coach reale come caso zero + video demo 60–90s.
2. **Time-to-value coach** → ✅ template + duplica + copia su più atleti + ✅ import da Excel/Sheets (2026-09-26).
3. **Adozione atleta** → ✅ gamification + PWA install + ✅ push reminder allenamento + ✅ sessione persistente (2026-09-26). Blocker chiuso.
4. ~~**Fiducia minima (GDPR)**~~ → ✅ privacy in-app, export dati, wording onesto.

**Nice-to-have (retention/percezione):**
- Semplificare il default (modalità base PT vs toggle "Performance/Avanzato" per analytics S&C).
- ~~Nascondere tile wearable "Coming Soon" + de-enfatizzare nutrizione~~ → ✅ entrambi fatti (2026-09-26).
- ~~ACWR come supporto alla decisione con metodologia visibile~~ → ✅ individualizzato + framing onesto + gate (2026-09-26). Decadimento su calendario (#4) valutato e scartato (peggiora coi dati sparsi). Resta opzionale: toggle di disattivazione.
- ~~Card-ificazione tabella Storico su mobile~~ → ✅ fatto (2026-09-26).

**Rimandati (P.IVA / costi):**
- Billing reale (codice + checklist Stripe pronti).
- Upgrade analisi automatica via Claude API (edge function + `ANTHROPIC_API_KEY`, fallback engine locale).
