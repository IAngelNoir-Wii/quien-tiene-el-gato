import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CARTONES } from '../data/boards';
import { Carton } from '../data/catalog';
import { PREGUNTAS } from '../data/questions';
import { PistaRegistrada, NotasTablero, crearNotasIniciales } from '../engine/deduction';
import { IntentoGato, responderPregunta, verificarSolucionGato } from '../engine/evaluator';
import { FaseJuego, Lado, SubEstado } from '../engine/gameLoop';
import { db } from './config';

export type ModoSala = '1v1' | '2v2' | '1v5';

export interface JugadorSala {
  uid: string;
  nombre: string;
  equipo: 'A' | 'B' | 'FFA';
}

export interface AccionPendiente {
  id: string;
  tipo: 'PREGUNTA' | 'ADIVINAR';
  deLado: Lado | 'CHALLENGER';
  deUid: string;
  preguntaId?: number;
  intento?: IntentoGato;
}

export interface EstadoPublico2Lados {
  A: { manoIds: number[]; usadasIds: number[]; pistas: PistaRegistrada[] };
  B: { manoIds: number[]; usadasIds: number[]; pistas: PistaRegistrada[] };
  reservaIds: number[];
  fase: FaseJuego;
  subEstado: SubEstado;
  turno: Lado;
  deduccionListos: Record<Lado, boolean>;
  ganador: Lado | null;
  historial: string[];
}

export interface EstadoPublico1v5 {
  ronda: number; // 1..6
  ordenRotacion: string[]; // 6 UIDs
  designadoUid: string;
  scores: Record<string, number>;
  manos: Record<string, number[]>;
  usadas: Record<string, number[]>;
  pistas: Record<string, PistaRegistrada[]>;
  reservaIds: number[];
  eliminadosRonda: string[];
  resueltosRonda: string[];
  turnoUid: string;
  historial: string[];
}

export interface SalaDoc {
  id: string;
  codigo: string;
  modo: ModoSala;
  status: 'waiting' | 'playing' | 'finished';
  hostUid: string;
  playerIds: string[];
  jugadores: Record<string, JugadorSala>;
  capacidad: number;
  createdAt: number;
  pendiente: AccionPendiente | null;
  game2Lados?: EstadoPublico2Lados;
  game1v5?: EstadoPublico1v5;
  ganadorTexto?: string;
}

export interface MensajeChat {
  id?: string;
  uid: string;
  nombre: string;
  texto: string;
  canal: 'general' | 'A' | 'B';
  createdAt: number;
}

function barajar<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generarCodigo(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export async function crearSala(modo: ModoSala, uid: string, nombre: string): Promise<string> {
  const codigo = generarCodigo();
  const capacidad = modo === '1v1' ? 2 : modo === '2v2' ? 4 : 6;
  const equipo = modo === '1v5' ? 'FFA' : 'A';

  const nuevaSala: Omit<SalaDoc, 'id'> = {
    codigo,
    modo,
    status: 'waiting',
    hostUid: uid,
    playerIds: [uid],
    jugadores: { [uid]: { uid, nombre, equipo } },
    capacidad,
    createdAt: Date.now(),
    pendiente: null,
  };

  const ref = doc(db, 'rooms', codigo);
  await setDoc(ref, nuevaSala);
  return codigo;
}

export async function unirseASala(codigo: string, uid: string, nombre: string): Promise<void> {
  const codeUpper = codigo.trim().toUpperCase();
  const ref = doc(db, 'rooms', codeUpper);
  const snap = await getDoc(ref);

  if (!snap.exists()) throw new Error('Sala no encontrada.');
  const sala = snap.data() as SalaDoc;

  if (sala.playerIds.includes(uid)) return;
  if (sala.status !== 'waiting' || sala.playerIds.length >= sala.capacidad) {
    throw new Error('La sala ya está llena o en curso.');
  }

  let equipo: 'A' | 'B' | 'FFA' = 'FFA';
  if (sala.modo === '1v1') {
    equipo = 'B';
  } else if (sala.modo === '2v2') {
    const countA = Object.values(sala.jugadores).filter((j) => j.equipo === 'A').length;
    equipo = countA < 2 ? 'A' : 'B';
  }

  await updateDoc(ref, {
    playerIds: [...sala.playerIds, uid],
    [`jugadores.${uid}`]: { uid, nombre, equipo },
  });
}

export async function iniciarSala(sala: SalaDoc): Promise<void> {
  const mazo = barajar(PREGUNTAS.map((p) => p.id));
  const ref = doc(db, 'rooms', sala.codigo);

  if (sala.modo === '1v1' || sala.modo === '2v2') {
    // Inicializa notas compartidas en Firestore (clave para 2vs2)
    await setDoc(doc(db, 'rooms', sala.codigo, 'notes', 'A'), {
      ownerUids: Object.values(sala.jugadores).filter((j) => j.equipo === 'A').map((j) => j.uid),
      tablero: crearNotasIniciales(),
    });
    await setDoc(doc(db, 'rooms', sala.codigo, 'notes', 'B'), {
      ownerUids: Object.values(sala.jugadores).filter((j) => j.equipo === 'B').map((j) => j.uid),
      tablero: crearNotasIniciales(),
    });

    await updateDoc(ref, {
      status: 'playing',
      game2Lados: {
        A: { manoIds: mazo.slice(0, 15), usadasIds: [], pistas: [] },
        B: { manoIds: mazo.slice(15, 30), usadasIds: [], pistas: [] },
        reservaIds: mazo.slice(30, 40),
        fase: 1,
        subEstado: 'TURNOS',
        turno: 'A',
        deduccionListos: { A: false, B: false },
        ganador: null,
        historial: [`Partida ${sala.modo} iniciada. Fase 1: 15 preguntas por bando.`],
      },
    });
    return;
  }

  // Modo 1vs5: 6 rondas rotativas
  const orden = barajar(sala.playerIds);
  const designado = orden[0];
  const retadores = orden.filter((id) => id !== designado);
  const manos: Record<string, number[]> = {};
  const usadas: Record<string, number[]> = {};
  const pistas: Record<string, PistaRegistrada[]> = {};

  retadores.forEach((uid, idx) => {
    manos[uid] = mazo.slice(idx * 6, (idx + 1) * 6);
    usadas[uid] = [];
    pistas[uid] = [];
  });

  await updateDoc(ref, {
    status: 'playing',
    game1v5: {
      ronda: 1,
      ordenRotacion: orden,
      designadoUid: designado,
      scores: Object.fromEntries(orden.map((id) => [id, 0])),
      manos,
      usadas,
      pistas,
      reservaIds: mazo.slice(30, 40),
      eliminadosRonda: [],
      resueltosRonda: [],
      turnoUid: retadores[0],
      historial: [`Ronda 1/6 iniciada. Jugador designado: ${sala.jugadores[designado].nombre}`],
    },
  });
}

/**
 * Cada bando genera y guarda SU propio cartón secreto para que el rival no pueda leerlo.
 */
export async function asegurarMiCartonSecreto(
  codigo: string,
  secretKey: string,
  ownerUids: string[]
): Promise<Carton> {
  const ref = doc(db, 'rooms', codigo, 'secrets', secretKey);
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.data().carton as Carton;

  const carton = CARTONES[Math.floor(Math.random() * CARTONES.length)];
  await setDoc(ref, { carton, ownerUids });
  return carton;
}

/**
 * El cliente del dueño del cartón evalúa automáticamente las preguntas/intentos dirigidos a su cartón.
 */
export async function resolverPendienteConMiCarton(
  sala: SalaDoc,
  miCarton: Carton
): Promise<void> {
  if (!sala.pendiente) return;
  const ref = doc(db, 'rooms', sala.codigo);
  const p = sala.pendiente;

  if ((sala.modo === '1v1' || sala.modo === '2v2') && sala.game2Lados) {
    const g = structuredClone(sala.game2Lados);
    const atacante = p.deLado as Lado;

    if (p.tipo === 'PREGUNTA' && p.preguntaId) {
      const pregunta = PREGUNTAS.find((q) => q.id === p.preguntaId)!;
      const respuesta = responderPregunta(miCarton, pregunta);

      g[atacante].manoIds = g[atacante].manoIds.filter((id) => id !== p.preguntaId);
      g[atacante].usadasIds.push(p.preguntaId);
      g[atacante].pistas.push({ pregunta, respuesta });
      g.historial.push(`[Fase ${g.fase}] Equipo ${atacante} pregunta #${pregunta.id} -> ${respuesta}`);

      if ((g.fase === 1 || g.fase === 2) && g.A.manoIds.length === 0 && g.B.manoIds.length === 0) {
        g.subEstado = g.fase === 1 ? 'DEDUCCION_1' : 'DEDUCCION_2';
        g.deduccionListos = { A: false, B: false };
      } else {
        g.turno = atacante === 'A' ? 'B' : 'A';
      }

      await updateDoc(ref, { game2Lados: g, pendiente: null });
    } else if (p.tipo === 'ADIVINAR' && p.intento) {
      const acerto = verificarSolucionGato(miCarton, p.intento);
      if (acerto) {
        g.ganador = atacante;
        g.subEstado = 'FINALIZADO';
        g.historial.push(`¡Equipo ${atacante} ACERTÓ EL GATO y gana la partida!`);
        await updateDoc(ref, {
          game2Lados: g,
          pendiente: null,
          status: 'finished',
          ganadorTexto: `Equipo ${atacante}`,
        });
      } else {
        g.historial.push(`Equipo ${atacante} falló su intento.`);
        if (g.subEstado === 'TURNOS') {
          g.turno = atacante === 'A' ? 'B' : 'A';
        } else {
          g.deduccionListos[atacante] = true;
        }
        await updateDoc(ref, { game2Lados: g, pendiente: null });
      }
    }
    return;
  }

  // Modo 1vs5: el Jugador Designado responde al retador
  if (sala.modo === '1v5' && sala.game1v5) {
    const g = structuredClone(sala.game1v5);
    const uid = p.deUid;

    if (p.tipo === 'PREGUNTA' && p.preguntaId) {
      const pregunta = PREGUNTAS.find((q) => q.id === p.preguntaId)!;
      const respuesta = responderPregunta(miCarton, pregunta);
      g.manos[uid] = (g.manos[uid] ?? []).filter((id) => id !== p.preguntaId);
      g.usadas[uid] = [...(g.usadas[uid] ?? []), p.preguntaId];
      g.pistas[uid] = [...(g.pistas[uid] ?? []), { pregunta, respuesta }];
      g.historial.push(`${sala.jugadores[uid].nombre} preguntó #${pregunta.id} -> ${respuesta}`);
    } else if (p.tipo === 'ADIVINAR' && p.intento) {
      const acerto = verificarSolucionGato(miCarton, p.intento);
      if (acerto) {
        const pts = Math.max(1, 6 - g.resueltosRonda.length);
        g.scores[uid] = (g.scores[uid] ?? 0) + pts;
        g.resueltosRonda.push(uid);
        g.historial.push(`¡${sala.jugadores[uid].nombre} adivinó (+${pts} pts)!`);
      } else {
        g.eliminadosRonda.push(uid);
        g.scores[g.designadoUid] = (g.scores[g.designadoUid] ?? 0) + 1;
        g.historial.push(`${sala.jugadores[uid].nombre} falló y quedó eliminado de esta ronda.`);
      }
    }

    const activos = g.ordenRotacion.filter(
      (id) => id !== g.designadoUid && !g.eliminadosRonda.includes(id) && !g.resueltosRonda.includes(id)
    );

    if (activos.length === 0) {
      // Termina la ronda: rotar al siguiente designado o finalizar partida
      if (g.ronda >= 6) {
        await updateDoc(ref, { game1v5: g, pendiente: null, status: 'finished' });
        return;
      }
      const nuevaRonda = g.ronda + 1;
      const nuevoDesig = g.ordenRotacion[nuevaRonda - 1];
      const nuevosRet = g.ordenRotacion.filter((id) => id !== nuevoDesig);
      const mazo = barajar(PREGUNTAS.map((q) => q.id));

      nuevosRet.forEach((id, i) => {
        g.manos[id] = mazo.slice(i * 6, (i + 1) * 6);
        g.usadas[id] = [];
        g.pistas[id] = [];
      });
      g.ronda = nuevaRonda;
      g.designadoUid = nuevoDesig;
      g.reservaIds = mazo.slice(30, 40);
      g.eliminadosRonda = [];
      g.resueltosRonda = [];
      g.turnoUid = nuevosRet[0];
      g.historial.push(`--- Ronda ${nuevaRonda}/6: Designado ${sala.jugadores[nuevoDesig].nombre} ---`);
    } else {
      const idxActual = activos.indexOf(uid);
      g.turnoUid = activos[(idxActual + 1) % activos.length];
    }

    await updateDoc(ref, { game1v5: g, pendiente: null });
  }
}

export async function enviarChat(
  codigo: string,
  uid: string,
  nombre: string,
  texto: string,
  canal: 'general' | 'A' | 'B'
) {
  await addDoc(collection(db, 'rooms', codigo, 'messages'), {
    uid,
    nombre,
    texto,
    canal,
    createdAt: Date.now(),
  });
}

export async function actualizarNotasEquipo(codigo: string, equipo: 'A' | 'B', tablero: NotasTablero) {
  await updateDoc(doc(db, 'rooms', codigo, 'notes', equipo), { tablero });
}

export function suscribirMisSalas(uid: string, cb: (salas: SalaDoc[]) => void) {
  const q = query(collection(db, 'rooms'), where('playerIds', 'array-contains', uid));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SalaDoc, 'id'>) })));
  });
}

export function suscribirSalasAbiertas(cb: (salas: SalaDoc[]) => void) {
  const q = query(collection(db, 'rooms'), where('status', '==', 'waiting'), limit(20));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SalaDoc, 'id'>) })));
  });
}

export function suscribirSala(codigo: string, cb: (sala: SalaDoc | null) => void) {
  return onSnapshot(doc(db, 'rooms', codigo), (snap) => {
    cb(snap.exists() ? { id: snap.id, ...(snap.data() as Omit<SalaDoc, 'id'>) } : null);
  });
}

export function suscribirChat(codigo: string, cb: (msgs: MensajeChat[]) => void) {
  const q = query(collection(db, 'rooms', codigo, 'messages'), orderBy('createdAt', 'asc'));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as MensajeChat) })));
  });
}

export function suscribirNotasEquipo(codigo: string, equipo: 'A' | 'B', cb: (n: NotasTablero) => void) {
  return onSnapshot(doc(db, 'rooms', codigo, 'notes', equipo), (snap) => {
    if (snap.exists()) cb(snap.data().tablero as NotasTablero);
  });
}