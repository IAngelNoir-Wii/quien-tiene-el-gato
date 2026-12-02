import { CARTONES } from '../data/boards';
import { Carton } from '../data/catalog';
import { PREGUNTAS, Pregunta } from '../data/questions';
import { PistaRegistrada } from './deduction';
import { IntentoGato, responderPregunta, verificarSolucionGato } from './evaluator';

export type Lado = 'A' | 'B';
export type FaseJuego = 1 | 2 | 3;
export type SubEstado = 'TURNOS' | 'DEDUCCION_1' | 'DEDUCCION_2' | 'FINALIZADO';

export interface EstadoJugador {
  carton: Carton;
  manoIds: number[];
  usadasIds: number[];
  pistas: PistaRegistrada[];
}

export interface EstadoPartida {
  A: EstadoJugador;
  B: EstadoJugador;
  reservaIds: number[];
  fase: FaseJuego;
  subEstado: SubEstado;
  turno: Lado;
  yaCambioEnTurno: boolean;
  deduccionListos: Record<Lado, boolean>;
  ganador: Lado | null;
  historial: string[];
}

function barajar<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function obtenerPregunta(id: number): Pregunta {
  const p = PREGUNTAS.find((q) => q.id === id);
  if (!p) throw new Error(`Pregunta ${id} no existe`);
  return p;
}

export function iniciarPartida1v1(cartonA?: Carton, cartonB?: Carton): EstadoPartida {
  const cartonesBarajados = barajar(CARTONES);
  const cA = cartonA ?? cartonesBarajados[0];
  const cB = cartonB ?? cartonesBarajados.find((c) => c.id !== cA.id)!;

  const mazo = barajar(PREGUNTAS.map((p) => p.id));

  return {
    A: { carton: cA, manoIds: mazo.slice(0, 15), usadasIds: [], pistas: [] },
    B: { carton: cB, manoIds: mazo.slice(15, 30), usadasIds: [], pistas: [] },
    reservaIds: mazo.slice(30, 40),
    fase: 1,
    subEstado: 'TURNOS',
    turno: 'A',
    yaCambioEnTurno: false,
    deduccionListos: { A: false, B: false },
    ganador: null,
    historial: [`Partida iniciada (Cartón A: ${cA.id} | Cartón B: ${cB.id}). Fase 1: 15 preguntas por lado.`],
  };
}

function clonarEstado(s: EstadoPartida): EstadoPartida {
  return {
    ...s,
    A: { ...s.A, manoIds: [...s.A.manoIds], usadasIds: [...s.A.usadasIds], pistas: [...s.A.pistas] },
    B: { ...s.B, manoIds: [...s.B.manoIds], usadasIds: [...s.B.usadasIds], pistas: [...s.B.pistas] },
    reservaIds: [...s.reservaIds],
    deduccionListos: { ...s.deduccionListos },
    historial: [...s.historial],
  };
}

function avanzarDespuesDeTurno(s: EstadoPartida, ladoActual: Lado): void {
  s.yaCambioEnTurno = false;

  if ((s.fase === 1 || s.fase === 2) && s.A.manoIds.length === 0 && s.B.manoIds.length === 0) {
    s.subEstado = s.fase === 1 ? 'DEDUCCION_1' : 'DEDUCCION_2';
    s.deduccionListos = { A: false, B: false };
    s.historial.push(`--- Momento de Deducción (Fin de Fase ${s.fase}) ---`);
    return;
  }

  const siguiente: Lado = ladoActual === 'A' ? 'B' : 'A';
  // Si en Fase 1 o 2 el siguiente ya agotó sus cartas, continúa quien aún tiene preguntas
  if (s.fase < 3 && s[siguiente].manoIds.length === 0 && s[ladoActual].manoIds.length > 0) {
    s.turno = ladoActual;
    return;
  }

  s.turno = siguiente;
}

function avanzarDesdeDeduccion(s: EstadoPartida): void {
  if (s.ganador || !s.deduccionListos.A || !s.deduccionListos.B) return;

  if (s.subEstado === 'DEDUCCION_1') {
    s.A.manoIds.push(...s.reservaIds.slice(0, 5));
    s.B.manoIds.push(...s.reservaIds.slice(5, 10));
    s.reservaIds = [];
    s.fase = 2;
    s.subEstado = 'TURNOS';
    s.turno = 'A';
    s.yaCambioEnTurno = false;
    s.historial.push('--- Fase 2: Se reparten las 10 preguntas restantes (5 para cada uno) ---');
  } else if (s.subEstado === 'DEDUCCION_2') {
    s.fase = 3;
    s.subEstado = 'TURNOS';
    s.turno = 'A';
    s.yaCambioEnTurno = false;
    s.historial.push('--- Fase 3: Intercambio libre de preguntas entre jugadores ---');
  }
}

export function obtenerPreguntasIntercambiablesRival(state: EstadoPartida, lado: Lado): Pregunta[] {
  const jugador = state[lado];
  const rival = state[lado === 'A' ? 'B' : 'A'];

  if (state.fase < 3) {
    return rival.manoIds.map(obtenerPregunta);
  }

  return rival.usadasIds
    .filter((id) => !jugador.usadasIds.includes(id) && !jugador.manoIds.includes(id))
    .map(obtenerPregunta);
}

export function hacerPregunta(state: EstadoPartida, lado: Lado, preguntaId: number): EstadoPartida {
  const s = clonarEstado(state);
  if (s.ganador || s.subEstado !== 'TURNOS' || s.turno !== lado) return s;

  const jugador = s[lado];
  const rival = s[lado === 'A' ? 'B' : 'A'];
  if (!jugador.manoIds.includes(preguntaId)) return s;

  const pregunta = obtenerPregunta(preguntaId);
  const respuesta = responderPregunta(rival.carton, pregunta);

  jugador.manoIds = jugador.manoIds.filter((id) => id !== preguntaId);
  jugador.usadasIds.push(preguntaId);
  jugador.pistas.push({ pregunta, respuesta });

  s.historial.push(`[Fase ${s.fase}] ${lado} pregunta (#${pregunta.id}): "${pregunta.texto}" -> Respuesta: ${respuesta}`);
  avanzarDespuesDeTurno(s, lado);
  return s;
}

/**
 * Intercambia una carta sin perder el derecho a preguntar en ese mismo turno (máximo 1 cambio por turno).
 */
export function intercambiarPregunta(
  state: EstadoPartida,
  lado: Lado,
  darPreguntaId: number,
  pedirPreguntaId?: number
): EstadoPartida {
  const s = clonarEstado(state);
  if (s.ganador || s.subEstado !== 'TURNOS' || s.turno !== lado || s.yaCambioEnTurno) return s;

  const jugador = s[lado];
  const rival = s[lado === 'A' ? 'B' : 'A'];

  if (s.fase < 3) {
    if (!jugador.manoIds.includes(darPreguntaId) || rival.manoIds.length === 0) return s;
    const elegidaId = pedirPreguntaId && rival.manoIds.includes(pedirPreguntaId)
      ? pedirPreguntaId
      : rival.manoIds[0];

    jugador.manoIds = jugador.manoIds.filter((id) => id !== darPreguntaId);
    rival.manoIds = rival.manoIds.filter((id) => id !== elegidaId);
    jugador.manoIds.push(elegidaId);
    rival.manoIds.push(darPreguntaId);

    s.yaCambioEnTurno = true;
    s.historial.push(`[Fase ${s.fase}] ${lado} cambió carta #${darPreguntaId} por #${elegidaId}.`);
  } else {
    const disponibles = obtenerPreguntasIntercambiablesRival(s, lado);
    if (disponibles.length === 0) return s;
    const elegidaId = pedirPreguntaId && disponibles.some((p) => p.id === pedirPreguntaId)
      ? pedirPreguntaId
      : disponibles[0].id;

    jugador.manoIds.push(elegidaId);
    s.yaCambioEnTurno = true;
    s.historial.push(`[Fase 3] ${lado} pidió la pregunta #${elegidaId}.`);
  }

  return s;
}

export function puedeAdivinarAhora(s: { fase: FaseJuego; subEstado: SubEstado }): boolean {
  return (
    s.subEstado === 'DEDUCCION_1' ||
    s.subEstado === 'DEDUCCION_2' ||
    (s.subEstado === 'TURNOS' && s.fase >= 2)
  );
}

export function intentarAdivinar(state: EstadoPartida, lado: Lado, intento: IntentoGato): EstadoPartida {
  const s = clonarEstado(state);
  if (s.ganador || !puedeAdivinarAhora(s)) return s;

  const rival = s[lado === 'A' ? 'B' : 'A'];
  const acerto = verificarSolucionGato(rival.carton, intento);
  const resumen = `Casa ${intento.posicion} | ${intento.color} | ${intento.pais} | ${intento.comida} | ${intento.bebida}`;

  if (acerto) {
    s.ganador = lado;
    s.subEstado = 'FINALIZADO';
    s.historial.push(`¡${lado} ACERTÓ EL GATO! (${resumen})`);
    return s;
  }

  s.historial.push(`${lado} intentó adivinar (${resumen}) y FALLÓ.`);

  if (s.subEstado === 'TURNOS') {
    avanzarDespuesDeTurno(s, lado);
  } else if (s.subEstado === 'DEDUCCION_1' || s.subEstado === 'DEDUCCION_2') {
    s.deduccionListos[lado] = true;
    avanzarDesdeDeduccion(s);
  }

  return s;
}

export function pasarTurnoODeduccion(state: EstadoPartida, lado: Lado): EstadoPartida {
  const s = clonarEstado(state);
  if (s.ganador) return s;

  if (s.subEstado === 'DEDUCCION_1' || s.subEstado === 'DEDUCCION_2') {
    s.deduccionListos[lado] = true;
    s.historial.push(`${lado} pasa en momento de deducción.`);
    avanzarDesdeDeduccion(s);
  } else if (s.subEstado === 'TURNOS' && s.turno === lado) {
    avanzarDespuesDeTurno(s, lado);
  }

  return s;
}
