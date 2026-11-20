<p align="center">
  <img src="public/icon-512.png" width="112" alt="Fanta Ufficio icon">
</p>

<h1 align="center">Fanta Ufficio</h1>

<p align="center">
  An office card game: photograph the legendary creatures of your office, the group votes, you collect the cards.<br>
  <a href="#english">English</a> · <a href="#italiano">Italiano</a> · <a href="https://davide-mariotti.github.io/apps/fantaufficio/">Website</a> · <a href="https://davide-mariotti.github.io/fantaufficio/">Open the app</a>
</p>

<p align="center">
  <a href="https://ko-fi.com/Z0X32ATNHL"><img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Buy me a coffee on Ko-fi"></a>
</p>

<p align="center">
  <img src="docs/screenshots/phones.webp" width="860" alt="Four screens: the album of cards, a capture waiting for votes in the chat, the photo with faces covered, the standings">
</p>

---

## English

### What it does

- A photo card game for the office: 47 creatures (the Developer in Crisis, the Coffee Queue, the Supreme Boss and friends), each with a challenge, the photo you bring as proof.
- You take the photo and the faces are covered on your phone, before anything is sent. Whatever the detector missed, you cover with a tap.
- The photo lands in the group chat and the others vote. Enough yes and the card is yours, as many no and it goes back to the deck. Nobody votes on their own photos, and a vote can't be changed.
- Groups: one person creates the group and shares a code or a link. Each group has its own chat, votes and standings. The creator decides how many votes settle a capture, and can remove photos, messages and people.
- Standings, everyone's album with the date of each capture, a badge on the chat when something waits for your vote, a notification when the app is open in the background.
- Runs in the browser and installs on the home screen.

### What it doesn't do

- It doesn't speak English: cards and app are in Italian.
- No notifications with the app closed. That takes a server, and this game doesn't have one.
- It doesn't promise to find every face. The detector is good, not perfect: look at the photo before sending it.
- It isn't for photographing people who don't want to be in the picture. The rules say so, and the group can vote no.
- No ads, no analytics. Names, photos and messages live in Firebase (Google) and only the group can read them.
- It needs a Google account.

### How to use it

1. Open [davide-mariotti.github.io/fantaufficio](https://davide-mariotti.github.io/fantaufficio/) and sign in with Google. On a phone, add it to the home screen: the login page explains how.
2. **Create a group** (a name and how many votes settle a capture) or **enter with a code**. The invite link is in your profile.
3. **Album**: pick a card, read the challenge, tap **Capture**, take or choose the photo. Check the covered faces, tap to cover more, send it.
4. **Chat**: vote on the others' photos. **Standings**: find out who really runs the place.

### How it works

1. React and Vite, built by a GitHub Action and served by GitHub Pages. Google sign-in through Firebase Authentication.
2. Firestore keeps `groups/{code}` with `members`, `messages`, `claims` and `photos`. The invite code is the group id, and groups can't be listed.
3. Scores are never stored: the app adds up the approved captures. `firestore.rules` decides what a vote may write (your name, once, and the status that follows from the quorum), so nobody hands themselves points from the browser console.
4. Photos are shrunk to 960 px, faces are found by face-api (TinyFaceDetector, in the browser) and pixelated, then the JPEG goes to Firestore, apart from the capture so the scores never download images. No server, no Cloud Functions, the free Spark plan is enough.
5. `src/game.js` holds the game rules without Firebase. `npm test` checks them, `test/rules.test.js` checks `firestore.rules` on the emulator.

### Build from source

```sh
npm install
npm test                                  # game rules
npm run dev                               # http://localhost:5173/fantaufficio/
cd test && npm install && npm test        # firestore.rules on the Firestore emulator (Java 11+)
```

To try it without touching the real project: start the emulators with `test/node_modules/.bin/firebase emulators:start`, open the dev page with `?emu`, sign in from the browser console with `devLogin('Name')`. `node test/seed.js <code> <uid>` fills a group with demo captures. Icons: `node scripts/make-icons.mjs`.

### Support

If Fanta Ufficio made the coffee queue more interesting, you can [buy me a coffee on Ko-fi](https://ko-fi.com/Z0X32ATNHL). I'll drink it in the queue.

### License

[MIT](LICENSE). Card art generated with AI for this game. face-api by Vladimir Mandic (MIT) with its TinyFaceDetector model, Firebase JavaScript SDK (Apache-2.0), React (MIT), Lucide icons (ISC), Geist, Geist Mono and Instrument Serif fonts (SIL Open Font License).

---

## Italiano

### Cosa fa

- Un gioco di carte fotografiche per l'ufficio: 47 creature (il Dev in Crisi, la Coda al Caffè, il Boss Supremo e compagnia), ognuna con una sfida, la foto da portare come prova.
- Scatti la foto e i volti si coprono sul telefono, prima che parta qualsiasi cosa. Quello che il riconoscimento non vede, lo copri tu con un tocco.
- La foto finisce nella chat del gruppo e gli altri votano. Con abbastanza sì la carta è tua, con altrettanti no torna nel mazzo. Nessuno vota le proprie foto, e il voto non si cambia.
- Gruppi: uno lo crea e gira un codice o un link. Ogni gruppo ha la sua chat, i suoi voti e la sua classifica. Chi l'ha creato decide quanti voti servono e può togliere foto, messaggi e persone.
- Classifica, l'album di ciascuno con la data di ogni cattura, un contatore sulla chat quando qualcosa aspetta il tuo voto, una notifica se l'app è aperta in secondo piano.
- Gira nel browser e si installa sulla schermata Home.

### Cosa non fa

- Non parla inglese: carte e app sono in italiano.
- Niente notifiche ad app chiusa. Servirebbe un server, e questo gioco non ce l'ha.
- Non garantisce di trovare tutti i volti. Il riconoscimento è bravo, non infallibile: guarda la foto prima di mandarla.
- Non serve a fotografare chi non vuole esserci. Lo dicono le regole, e il gruppo può votare no.
- Niente pubblicità, niente statistiche. Nomi, foto e messaggi stanno su Firebase (Google) e li legge solo il gruppo.
- Serve un account Google.

### Come si usa

1. Apri [davide-mariotti.github.io/fantaufficio](https://davide-mariotti.github.io/fantaufficio/) e accedi con Google. Sul telefono aggiungila alla Home: la pagina d'accesso spiega come.
2. **Crea un gruppo** (un nome e quanti voti decidono una cattura) oppure **entra con un codice**. Il link d'invito è nel tuo profilo.
3. **Album**: scegli una carta, leggi la sfida, tocca **Cattura**, scatta o scegli la foto. Controlla i volti coperti, tocca per coprire altro, manda.
4. **Chat**: vota le foto degli altri. **Classifica**: scopri chi comanda davvero.

### Come funziona

1. React e Vite, compilati da una GitHub Action e pubblicati su GitHub Pages. L'accesso con Google passa da Firebase Authentication.
2. Firestore tiene `groups/{codice}` con `members`, `messages`, `claims` e `photos`. Il codice d'invito è l'id del gruppo, e i gruppi non si possono elencare.
3. I punteggi non sono salvati da nessuna parte: l'app somma le catture approvate. `firestore.rules` decide cosa può scrivere un voto (il tuo nome, una volta sola, e lo stato che ne segue col quorum), così nessuno si regala punti dalla console del browser.
4. La foto viene ridotta a 960 px, face-api (TinyFaceDetector, nel browser) trova i volti e li copre a mosaico, poi il JPEG va su Firestore, separato dalla cattura, così i punteggi non scaricano mai immagini. Niente server, niente Cloud Functions: basta il piano gratuito Spark.
5. `src/game.js` contiene le regole del gioco senza Firebase. `npm test` le controlla, `test/rules.test.js` controlla `firestore.rules` sull'emulatore.

### Compilarlo

```sh
npm install
npm test                                  # regole del gioco
npm run dev                               # http://localhost:5173/fantaufficio/
cd test && npm install && npm test        # firestore.rules sull'emulatore di Firestore (Java 11+)
```

Per provarlo senza toccare il progetto vero: avvia gli emulatori con `test/node_modules/.bin/firebase emulators:start`, apri la pagina di sviluppo con `?emu`, accedi dalla console del browser con `devLogin('Nome')`. `node test/seed.js <codice> <uid>` riempie un gruppo di catture di prova. Icone: `node scripts/make-icons.mjs`.

### Supporto

Se Fanta Ufficio ti ha reso più interessante la coda al caffè, puoi [offrirmene uno su Ko-fi](https://ko-fi.com/Z0X32ATNHL). Lo bevo in coda.

### Licenza

[MIT](LICENSE). Le illustrazioni delle carte sono generate con l'AI per questo gioco. face-api di Vladimir Mandic (MIT) col suo modello TinyFaceDetector, Firebase JavaScript SDK (Apache-2.0), React (MIT), icone Lucide (ISC), font Geist, Geist Mono e Instrument Serif (SIL Open Font License).
