// Demo data for screenshots, on the local emulator only (firebase emulators:start, then npm run dev and open ?emu).
// Create a group in the app, then: node seed.js <groupCode> <yourUid>. The card art stands in for the photos.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
const [code, me] = process.argv.slice(2);
const env = await initializeTestEnvironment({ projectId: 'fantaufficio-dm', firestore: { host: '127.0.0.1', port: 8080 } });
const now = Date.now(), min = 60000;
const t = (m) => Timestamp.fromMillis(now - m * min);
const photo = (id) => 'data:image/webp;base64,' + readFileSync(new URL(`../public/cards/${id}.webp`, import.meta.url)).toString('base64');
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const people = { bruno: 'Bruno Bianchi', carla: 'Carla Verdi', dario: 'Dario Neri', elena: 'Elena Gallo' };
  for (const [uid, name] of Object.entries(people)) await setDoc(doc(db, 'groups', code, 'members', uid), { name, photo: '', joinedAt: t(3000) });
  const claims = [
    ['c01', 'bruno', 'ceo_boss', 'approved', ['carla', 'dario'], [], 2900],
    ['c02', 'carla', 'printer_oracle', 'approved', ['bruno', 'elena'], [], 2500],
    ['c03', 'bruno', 'macchina_caffe', 'approved', ['carla', 'elena'], [], 2000],
    ['c04', me, 'mute_microphone', 'approved', ['bruno', 'carla'], [], 1800],
    ['c05', 'dario', 'chat_spammer', 'approved', ['elena', 'bruno'], [], 1500],
    ['c06', 'carla', 'snack_devourer', 'approved', ['dario', me], [], 1300],
    ['c07', 'bruno', 'wifi_shaman', 'approved', ['carla', me], ['dario'], 1100],
    ['c08', me, 'excel_guru', 'approved', ['elena', 'dario'], [], 900],
    ['c09', 'dario', 'hr_deity', 'rejected', ['bruno'], ['carla', 'elena'], 700],
    ['c10', 'carla', 'pen_thief', 'approved', ['bruno', 'dario'], [], 400],
    ['c11', 'bruno', 'pm_ottimista', 'pending', ['carla'], [], 95],
    ['c12', 'carla', 'office_phantom', 'pending', [], [], 40],
  ];
  for (const [id, uid, cardId, status, approvals, rejections, ago] of claims) {
    await setDoc(doc(db, 'groups', code, 'photos', id), { uid, data: photo(cardId) });
    await setDoc(doc(db, 'groups', code, 'claims', id), { uid, cardId, need: 2, approvals, rejections, status, createdAt: t(ago) });
  }
  const messages = [
    ['m1', 'bruno', 'Il capo al brindisi era una preda facile. Grazie spumante.', 2890],
    ['m2', 'elena', 'Chi ha visto la mia penna blu?', 410],
    ['m3', 'carla', 'Nessuno. Proprio nessuno.', 405],
    ['m4', 'dario', 'La stampante del secondo piano è di nuovo posseduta', 120],
    ['m5', 'bruno', 'Il PM ha appena detto "cinque minuti" davanti a tutti. Votate.', 90],
  ];
  for (const [id, uid, text, ago] of messages) await setDoc(doc(db, 'groups', code, 'messages', id), { uid, text, createdAt: t(ago) });
});
await env.cleanup();
console.log('seeded', code);
