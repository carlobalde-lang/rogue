# Shadow Survivors

Apri `index.html` in un browser moderno. Il gioco salva i progressi permanenti nel browser.

## Versione 2 (questa cartella)

Copia ottimizzata del gioco originale (`Roguelike`), che resta invariato.

- **Obiettivo della partita:** purifica 3 cuori oppure sopravvivi fino a 15:00 per evocare lo **Shadow Sovereign**. Sconfiggerlo vince la partita: schermata VICTORY e bonus di frammenti (`(150 + 40 × cuori) × scala difficoltà`). Codice in `js/28-run-goal.js`.
- **Limiti di crescita:** armi al massimo livello 8, livello 12 se la ricetta è completata; ogni passiva al massimo 5 volte; ricarica minima 30% del valore base (mai sotto 90 ms); vita massima 500; velocità massima 175% di quella iniziale; raccolta 420; rigenerazione 4 HP/s. A costruzione completa le carte vuote diventano cura, frammenti o +3% danno. Costanti in `js/01-defs.js` (`WEAPON_MAX_LEVEL`, `STAT_CAPS`).
- **Primi tre minuti più morbidi:** le ondate partono al 30% e arrivano al 100% a 3:00; i nemici normali generati in quella fase valgono più esperienza (fino a 2,5×), così il ritmo dei livelli resta invariato. Sciami solo dopo il primo minuto.
- **Guardiani ripetibili:** un cuore purificato nelle partite precedenti resta un portale, ma il suo Guardiano si risveglia come **Ascended Guardian** (I–IV): +40% vita e +12% danno per livello, +20/+10 frammenti per livello. Lo sblocco permanente dell'arma resta un bonus unico. Arma già al massimo: +15 frammenti.
- **Correzioni:** perdita di focus o cambio scheda azzerano i tasti e mettono in pausa; la carta Revive non compare se hai già 2 cariche (anche da Aegis); la vita guadagnata con i livelli rispetta il limite.
- **Mobile:** limite di 400 nemici contemporanei (desktop 800).
- **Struttura:** `js/13-render.js` è diviso in `js/render/13a…13f` (personaggi, mondo, nemici, erba, frame, sovrapposizioni), caricati in ordine con lo stesso comportamento. I moduli ES non sono stati introdotti: il browser li blocca aprendo `index.html` da file (`file://`), quindi il gioco richiederebbe un server locale.
- **Test:** `npm install`, poi `npm run setup` (scarica Chromium di Playwright) e `npm test`. Per usare Edge imposta la variabile d'ambiente `BROWSER_CHANNEL=msedge` prima di `npm test`. `npm run balance` ripete le simulazioni del bot.


## Migliorie grafiche (dicembre 2026)

- **Nemici leggibili:** ogni ombra ha un contorno chiaro di 1 pixel nel colore del suo archetipo e occhi più luminosi. Il contorno è calcolato una volta sola nello sprite in cache (`js/26-living-shadows.js`).
- **Terreno più calmo:** variazione delle piastrelle ridotta, lastre delle rovine meno frequenti e più tenui, riflessi dell'erba di prateria, savana e canyon attenuati.
- **Acqua, ghiaccio e lava:** angoli esterni arrotondati e una riva (schiuma, bordo di crosta) solo sui lati verso la terra. La lava non ha più il bordo per piastrella che la faceva sembrare un muro di mattoni.
- **Boschetti della prateria:** i cespugli d'erba alta sono ostacoli invalicabili ma prima si confondevano col prato. Ora hanno fili verde scuro e una base scura arrotondata, così si vedono da lontano.
- **Riscontro dei colpi:** alla morte le ombre si spezzano in schegge scure con il bordo colorato; élite e guardiani fermano l'azione per 45 ms (boss 110 ms) e scuotono la telecamera; anche Fire Blast e Soul Harvest danno un leggero tremolio.
- **Luce delle armi:** proiettili, fulmini ed esplosioni aprono buchi nell'oscurità e aggiungono un alone colorato (massimo 28 luci, 12 su mobile; solo con illuminazione attiva).
- **Stile pixel:** proiettili, fulmini e particelle sono disegnati a metà risoluzione e ingranditi senza sfumatura, con la stessa grana di mago, alberi e ombre (qualità 0–1).
- **Menu:** le emoji di menu, hub, guida, pausa e fine partita diventano icone pixel come quelle delle armi; il titolo ha un'ombra viola.
- **Atmosfera:** vignetta tinta col colore del bioma (stesso costo della vignetta normale) e grana leggera, solo alla qualità massima su desktop.
- Codice nuovo in `js/29-graphics-fx.js`.

## Mobile (dicembre 2026)

- **Visuale più ampia:** sui telefoni il mondo viene rimpicciolito finché il lato corto mostra almeno 480 pixel di gioco (un telefono largo 390 px vede circa il 23% in più in ogni direzione). Costanti `MOBILE_MIN_VIEW` e `MOBILE_MIN_ZOOM` in `js/00-utils.js`; desktop invariato.
- **Joystick:** compare dove appoggi il pollice e lo segue se lo trascini oltre il bordo, così cambiare direzione richiede una passata breve. Zona morta di 6 px, velocità piena all'80% del raggio, raggio proporzionato allo schermo. Un secondo dito non ruba più il joystick; se alzi il pollice e un altro dito è ancora appoggiato, il comando passa a quello. Dopo pausa e level-up il pollice ancora appoggiato riprende subito a muovere.
- **Guida al primo tocco:** a inizio partita un joystick tratteggiato con la scritta "Drag anywhere to move" resta visibile fino al primo tocco (al massimo 12 secondi).
- **Level-up senza scelte accidentali:** per 450 ms dopo la comparsa le carte ignorano i tocchi. In verticale le carte sono righe a tutta larghezza (icona a sinistra, testo a destra); in orizzontale tre carte compatte stanno in una sola schermata.
- **Pausa:** in verticale la schermata scorre e RESUME resta sempre in basso; in orizzontale statistiche a sinistra, impostazioni e pulsanti a destra.
- **Vibrazione:** breve vibrazione quando subisci danni (al massimo una ogni 220 ms) e al level-up; disattivabile in pausa ("Vibration"). Funziona su Android; iOS non la supporta e l'opzione resta nascosta.
- Pulsante dev spostato in basso a destra, lontano dal pollice sinistro; niente pull-to-refresh né menu del tocco prolungato.
- Codice in `js/30-mobile.js`, `css/mobile.css` e nella sezione joystick di `js/14-main.js`. Verifica: `node tools/verify-mobile-controls.cjs`.

## Revisione grafica e gameplay

- Interfaccia dark fantasy, carte e icone con cornici coerenti; armi evolute segnalate da un diamante dorato.
- Venti archetipi di ombre viventi: nucleo nero denso, sagome sfrangiate, filamenti e fumo animati, occhi pallidi. Sagome e animazioni restano disponibili a ogni qualità grafica; il lampo dei colpi segue il corpo.
- Tronchi e chiome separati; personaggio, nemici e chiome ordinati per profondità. Le chiome diventano trasparenti vicino al giocatore e alle minacce.
- Pavimentazione delle rovine con pietre, muschio e iscrizioni; fili d'erba con le palette originali.
- Proiettili ostili riconoscibili tramite diamanti rossi con bordi chiari, visibili anche davanti alle chiome.
- Scia d'erba schiacciata anche su mobile: campionamento ogni 80–120 ms durante il movimento, massimo tre impronte per campione, maschera limitata a 512 caselle e caricamenti GPU raggruppati. La qualità minima sospende l'effetto; una nuova partita azzera la scia.
- Obiettivo nel HUD: cuore da raggiungere, distanza in caselle, arma ottenibile e conto alla rovescia del guardiano.
- Santuari facoltativi lungo i percorsi: resta nel cerchio per sei secondi, anche non consecutivi, per ottenere 8 frammenti, 15% di cura ed esperienza. Ogni santuario paga una volta per partita.
- Difficoltà legata al livello: `min(max(livello - 1, 0), 30) * 0.12`; resta la crescita legata al tempo.
- Fortuna: probabilità normalizzate e limitate. Le carte leggendarie passano dal 7% senza fortuna a circa 15,9% con fortuna pari a 100% o superiore.

## Evoluzioni

Le coppie arma/passiva della guida conservano i bonus precedenti e aggiungono:

| Ricetta | Comportamento |
| --- | --- |
| Stormcaller | Due ramificazioni aggiuntive per bersaglio del fulmine |
| Inferno | Zone di fuoco persistenti dopo le esplosioni |
| Winter Guard | Tre schegge di ghiaccio orbitanti che danneggiano e rallentano |
| Soul Drinker | Una scia cremisi persistente davanti alla falce |
| Aegis | Gli scudi respingono i nemici comuni |
| Zephyr | Maggiore distanza dei boomerang |
| Bloom | Il veleno rallenta i nemici |
| Aberrance | Esplosione alla chiusura dei varchi |
| Spiked | I denti della sega respingono i nemici comuni |
| Bastion | Le torrette sparano tre colpi a ventaglio |
| Mystic Gaze | Le stelle attraversano più bersagli |
| Scourge | Tre rimbalzi extra e maggiore distanza dei frammenti |

`F2` apre il menu di sviluppo; `F4` mostra o nasconde FPS e pulsante di sviluppo.

## Verifica

`tools/verify-game.cjs` esegue una prova con Playwright (Chromium incluso, oppure Edge con `BROWSER_CHANNEL=msedge`): avvio, rarità, ricette, comportamenti delle armi, ricompense, tutti i biomi, quattro livelli grafici e viewport mobile. Salva le schermate in `artifacts/`.

Le verifiche usano Playwright installato con `npm install`. Le schermate generate restano escluse da Git.

Il bilanciamento va ulteriormente valutato con partite complete e build diverse; la verifica automatica controlla il funzionamento dei sistemi.
