import { doc, updateDoc } from 'firebase/firestore';
import { IntentoGato } from '../engine/evaluator';
import { Lado } from '../engine/gameLoop';
import { db } from './config';
import { SalaDoc } from './rooms';

export async function enviarPreguntaOnline(
  codigo: string,
  deLado: Lado | 'CHALLENGER',
  deUid: string,
  preguntaId: number
) {
  await updateDoc(doc(db, 'rooms', codigo), {
    pendiente: {
      id: crypto.randomUUID(),
      tipo: 'PREGUNTA',
      deLado,
      deUid,
      preguntaId,
    },
  });
}

export async function enviarAdivinanzaOnline(
  codigo: string,
  deLado: Lado | 'CHALLENGER',
  deUid: string,
  intento: IntentoGato
) {
  await updateDoc(doc(db, 'rooms', codigo), {
    pendiente: {
      id: crypto.randomUUID(),
      tipo: 'ADIVINAR',
      deLado,
      deUid,
      intento,
    },
  });
}

export async function intercambiarPreguntaOnline(
  sala: SalaDoc,
  lado: Lado,
  darId: number,
  pedirId: number
) {
  if (!sala.game2Lados) return;
  const g = structuredClone(sala.game2Lados);
  const rival: Lado = lado === 'A' ? 'B' : 'A';

  if (g.fase < 3) {
    if (!g[lado].manoIds.includes(darId) || !g[rival].manoIds.includes(pedirId)) return;
    g[lado].manoIds = g[lado].manoIds.filter((id) => id !== darId);
    g[rival].manoIds = g[rival].manoIds.filter((id) => id !== pedirId);
    g[lado].manoIds.push(pedirId);
    g[rival].manoIds.push(darId);
    g.historial.push(`[Fase ${g.fase}] Equipo ${lado} intercambió pregunta #${darId} por #${pedirId}.`);
  } else {
    g[lado].manoIds.push(pedirId);
    g.historial.push(`[Fase 3] Equipo ${lado} solicitó la pregunta #${pedirId} del equipo ${rival}.`);
  }

  g.turno = rival;
  await updateDoc(doc(db, 'rooms', sala.codigo), { game2Lados: g });
}

export async function pasarDeduccionOnline(sala: SalaDoc, lado: Lado) {
  if (!sala.game2Lados) return;
  const g = structuredClone(sala.game2Lados);

  if (g.subEstado === 'TURNOS') {
    g.turno = lado === 'A' ? 'B' : 'A';
    await updateDoc(doc(db, 'rooms', sala.codigo), { game2Lados: g });
    return;
  }

  g.deduccionListos[lado] = true;
  g.historial.push(`Equipo ${lado} terminó su deducción.`);

  if (g.deduccionListos.A && g.deduccionListos.B) {
    if (g.subEstado === 'DEDUCCION_1') {
      g.A.manoIds.push(...g.reservaIds.slice(0, 5));
      g.B.manoIds.push(...g.reservaIds.slice(5, 10));
      g.reservaIds = [];
      g.fase = 2;
      g.subEstado = 'TURNOS';
      g.turno = 'A';
      g.historial.push('--- Fase 2: repartidas las 10 preguntas restantes (5 por equipo) ---');
    } else if (g.subEstado === 'DEDUCCION_2') {
      g.fase = 3;
      g.subEstado = 'TURNOS';
      g.turno = 'A';
      g.historial.push('--- Fase 3: intercambio libre de preguntas ---');
    }
  }

  await updateDoc(doc(db, 'rooms', sala.codigo), { game2Lados: g });
}

export async function tomarReserva1v5(sala: SalaDoc, uid: string) {
  if (!sala.game1v5 || sala.game1v5.reservaIds.length === 0) return;
  const g = structuredClone(sala.game1v5);
  const nuevas = g.reservaIds.slice(0, 2);
  g.reservaIds = g.reservaIds.slice(2);
  g.manos[uid] = [...(g.manos[uid] ?? []), ...nuevas];
  g.historial.push(`${sala.jugadores[uid].nombre} tomó ${nuevas.length} cartas de la reserva.`);
  await updateDoc(doc(db, 'rooms', sala.codigo), { game1v5: g });
}