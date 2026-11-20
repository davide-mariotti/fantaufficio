import { useState } from 'react';
import { Camera, ThumbsUp, ScanFace, TriangleAlert, Copy, Smartphone } from 'lucide-react';
import { login } from '../firebase.js';
import { cardImage } from '../cards.js';

const BASE = import.meta.env.BASE_URL;
const ua = navigator.userAgent;
const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Google refuses to sign in inside app browsers (Instagram, Facebook, Android WebViews) and iOS browsers other than Safari.
const blocked = /FBAN|FBAV|Instagram|LinkedInApp|Line\/|; wv\)/i.test(ua)
  || (isIOS && !(/Apple/.test(navigator.vendor) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)));

export default function Login({ invited, notify }) {
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setBusy(true);
    try {
      await login();
    } catch (e) {
      if (e.code === 'auth/popup-blocked') notify('Il browser ha bloccato la finestra di Google: consenti i popup e riprova.', 'error');
      else if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') notify(`Accesso non riuscito (${e.code || e.message}).`, 'error');
      setBusy(false);
    }
  };

  const copyLink = () => navigator.clipboard.writeText(location.href).then(
    () => notify('Link copiato: incollalo in Safari o Chrome.'),
    () => notify("Non riesco a copiare: tieni premuto l'indirizzo in alto.", 'error'),
  );

  return (
    <div className="login">
      <div className="login-fan" aria-hidden="true">
        {['macchina_caffe', 'ceo_boss', 'dev_crisi'].map((id) => <img key={id} src={cardImage(id)} alt="" />)}
      </div>

      <div className="login-box">
        <p className="kicker reveal">{invited ? 'Ti hanno invitato in un gruppo' : "Un gioco per l'ufficio"}</p>
        <h1 className="h-display reveal" style={{ '--d': '80ms' }}>fanta<br />ufficio<span className="dot">.</span></h1>
        <p className="tagline reveal" style={{ '--d': '160ms' }}>
          Fotografa i colleghi <span className="serif">leggendari</span>. Gli altri votano, tu collezioni.
        </p>

        <ul className="pills reveal" style={{ '--d': '240ms' }}>
          <li><Camera aria-hidden="true" />47 carte da catturare</li>
          <li><ThumbsUp aria-hidden="true" />Decide il gruppo</li>
          <li><ScanFace aria-hidden="true" />Volti coperti prima dell'invio</li>
        </ul>

        {blocked ? (
          <div className="notice notice-warn reveal" style={{ '--d': '320ms' }}>
            <TriangleAlert aria-hidden="true" />
            <div>
              <b>Da qui Google non ti fa entrare.</b>
              <p>Sei nel browser di un'altra app. Apri questa pagina in {isIOS ? 'Safari' : 'Chrome'} e accedi da lì.</p>
              <button className="btn btn-ghost btn-sm" onClick={copyLink}><Copy aria-hidden="true" />Copia il link</button>
            </div>
          </div>
        ) : (
          <button className="btn btn-primary btn-lg reveal" style={{ '--d': '320ms' }} onClick={signIn} disabled={busy}>
            <img src={`${BASE}google.svg`} alt="" width="20" height="20" />
            {busy ? 'Un attimo...' : 'Accedi con Google'}
          </button>
        )}

        <details className="install reveal" style={{ '--d': '400ms' }}>
          <summary><Smartphone aria-hidden="true" />Mettila sulla schermata Home</summary>
          <div className="install-body">
            <div>
              <h2>iPhone, con Safari</h2>
              <ol><li>Tocca <b>Condividi</b>.</li><li>Scegli <b>Aggiungi alla schermata Home</b>.</li></ol>
            </div>
            <div>
              <h2>Android, con Chrome</h2>
              <ol><li>Tocca il menu <b>⋮</b> in alto a destra.</li><li>Scegli <b>Installa app</b> o <b>Aggiungi a schermata Home</b>.</li></ol>
            </div>
          </div>
        </details>

        <p className="foot reveal" style={{ '--d': '480ms' }}>
          Gratis, senza pubblicità. Di <a href="https://davide-mariotti.github.io/apps/fantaufficio/">Davide Mariotti</a>.
        </p>
      </div>
    </div>
  );
}
