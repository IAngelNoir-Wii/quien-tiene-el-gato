import { collection, doc, getDocs, increment, limit, orderBy, query, updateDoc } from 'firebase/firestore';
import { DificultadIA } from '../engine/ai';
import { PerfilUsuario } from './auth';
import { db } from './config';

export type ModoRanking = '1v1' | '2v2' | '1v5';

export async function obtenerTopRanking(modo: ModoRanking, max = 20): Promise<PerfilUsuario[]> {
  const q = query(
    collection(db, 'users'),
    orderBy(`stats.${modo}.points`, 'desc'),
    limit(max)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as PerfilUsuario);
}

export async function registrarResultado1v1o2v2(
  modo: '1v1' | '2v2',
  ganadoresUids: string[],
  perdedoresUids: string[]
) {
  const ptsWin = modo === '1v1' ? 25 : 20;
  const ptsLoss = modo === '1v1' ? -10 : -8;

  await Promise.all([
    ...ganadoresUids.map((uid) =>
      updateDoc(doc(db, 'users', uid), {
        [`stats.${modo}.points`]: increment(ptsWin),
        [`stats.${modo}.wins`]: increment(1),
        [`stats.${modo}.games`]: increment(1),
      })
    ),
    ...perdedoresUids.map((uid) =>
      updateDoc(doc(db, 'users', uid), {
        [`stats.${modo}.points`]: increment(ptsLoss),
        [`stats.${modo}.games`]: increment(1),
      })
    ),
  ]);
}

export async function registrarResultado1v5(scores: Record<string, number>) {
  const ordenados = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const premios = [35, 20, 10, 5, 2, 0];

  await Promise.all(
    ordenados.map(([uid], idx) =>
      updateDoc(doc(db, 'users', uid), {
        'stats.1v5.points': increment(premios[idx] ?? 0),
        'stats.1v5.wins': increment(idx === 0 ? 1 : 0),
        'stats.1v5.games': increment(1),
      })
    )
  );
}

export async function registrarVictoriaIA(uid: string, dificultad: DificultadIA) {
  const campo =
    dificultad === 'facil'
      ? 'stats.ai.facilWins'
      : dificultad === 'medio'
        ? 'stats.ai.medioWins'
        : 'stats.ai.dificilWins';

  await updateDoc(doc(db, 'users', uid), { [campo]: increment(1) });
}