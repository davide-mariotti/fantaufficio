import { Search, Camera, ThumbsUp, Trophy, ShieldCheck } from 'lucide-react';
import { Sheet } from './ui.jsx';

export default function Rules({ quorum, onClose }) {
  const steps = [
    [Search, 'Scegli una carta', "Nell'album ci sono 47 creature d'ufficio. Ognuna ha una sfida: la foto da portare come prova."],
    [Camera, 'Scatta la foto', 'Va bene anche uno screenshot, se la sfida lo chiede. I volti si coprono da soli; il resto lo copri tu toccando la foto.'],
    [ThumbsUp, 'Il gruppo vota', `La foto finisce in chat. Con ${quorum} sì la carta è tua, con ${quorum} no torna nel mazzo. Non voti le tue foto, e il voto non si cambia.`],
    [Trophy, 'Sali in classifica', 'Ogni carta vale dei punti, le più rare di più. Chi ne ha di più vince. Il premio è la gloria, che costa poco e non scade.'],
  ];
  return (
    <Sheet title="Come si gioca" onClose={onClose}>
      <p className="kicker">Come si gioca</p>
      <h2 className="sheet-title">Quattro regole, <span className="serif grad">niente di più</span>.</h2>
      <ol className="steps">
        {steps.map(([Icon, title, text], i) => (
          <li key={title}>
            <span className="icon-tile"><Icon aria-hidden="true" /></span>
            <div><b><span className="mono">{i + 1}.</span> {title}</b><p className="muted">{text}</p></div>
          </li>
        ))}
      </ol>
      <div className="notice">
        <ShieldCheck aria-hidden="true" />
        <p>Le foto le vede solo il tuo gruppo. Se esci dal gruppo, le tue foto e i tuoi messaggi spariscono con te. Fotografa le situazioni, non le persone che non vogliono esserci.</p>
      </div>
      <button className="btn btn-primary wide" onClick={onClose}>Si gioca</button>
    </Sheet>
  );
}
