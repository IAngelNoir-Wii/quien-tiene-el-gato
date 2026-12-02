import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { BEBIDAS, COLORES, COMIDAS, PAISES, Bebida, Color, Comida, Pais } from '../data/catalog';
import { PREGUNTAS } from '../data/questions';
import { DificultadIA, decidirTurnoIA } from './ai';
import { deducirTablero, extraerSolucionGato } from './deduction';
import {
  EstadoPartida,
  Lado,
  hacerPregunta,
  iniciarPartida1v1,
  intentarAdivinar,
  intercambiarPregunta,
  obtenerPreguntasIntercambiablesRival,
  pasarTurnoODeduccion,
  puedeAdivinarAhora,
} from './gameLoop';

function ejecutarTurnoIA(state: EstadoPartida, lado: Lado, dificultad: DificultadIA): EstadoPartida {
  const jugador = state[lado];
  

  if (state.subEstado === 'DEDUCCION_1' || state.subEstado === 'DEDUCCION_2') {
    const nivel = dificultad === 'facil' ? 'basico' : dificultad === 'medio' ? 'medio' : 'avanzado';
    const sol = extraerSolucionGato(deducirTablero(jugador.pistas, nivel));
    puedeAdivinar: puedeAdivinarAhora(state),
    return sol ? intentarAdivinar(state, lado, sol) : pasarTurnoODeduccion(state, lado);
  }

  const disponiblesRival = obtenerPreguntasIntercambiablesRival(state, lado);
  const accion = decidirTurnoIA({
    dificultad,
    pistasObtenidas: jugador.pistas,
    manoIA: jugador.manoIds.map((id) => PREGUNTAS.find((q) => q.id === id)!),
    puedeIntercambiar: disponiblesRival.length > 0,
    preguntasRivalDisponibles: disponiblesRival,
  });

  if (accion.tipo === 'ADIVINAR') {
    return intentarAdivinar(state, lado, accion.intento);
  }
  if (accion.tipo === 'INTERCAMBIAR') {
    return intercambiarPregunta(state, lado, accion.darPreguntaId, accion.pedirPreguntaId);
  }
  if (jugador.manoIds.includes(accion.preguntaId)) {
    return hacerPregunta(state, lado, accion.preguntaId);
  }
  return pasarTurnoODeduccion(state, lado);
}

function simularIAvsIA(difA: DificultadIA, difB: DificultadIA): void {
  let state = iniciarPartida1v1();
  let pasos = 0;

  while (!state.ganador && pasos < 120) {
    pasos++;
    if (state.subEstado === 'DEDUCCION_1' || state.subEstado === 'DEDUCCION_2') {
      if (!state.deduccionListos.A) state = ejecutarTurnoIA(state, 'A', difA);
      if (!state.ganador && !state.deduccionListos.B) state = ejecutarTurnoIA(state, 'B', difB);
    } else {
      const dif = state.turno === 'A' ? difA : difB;
      state = ejecutarTurnoIA(state, state.turno, dif);
    }
  }

  console.log('\n=== BITÁCORA DE PARTIDA ===');
  state.historial.forEach((linea) => console.log(linea));
  console.log(`\nGanador: ${state.ganador ?? 'Empate'} en ${pasos} acciones.`);
}

async function jugarContraIA(): Promise<void> {
  const rl = readline.createInterface({ input, output });
  let state = iniciarPartida1v1();

  console.log('\n¡Bienvenido a ¿Quién tiene el gato?! Tú eres el Jugador A vs IA Difícil (B).');
  console.log('Tu cartón secreto (el que la IA intenta adivinar):');
  console.table(state.A.carton.casas);

  while (!state.ganador) {
    if (state.subEstado === 'DEDUCCION_1' || state.subEstado === 'DEDUCCION_2') {
      console.log(`\n=== ${state.subEstado} ===`);
      const resp = await rl.question('¿Quieres intentar adivinar al Gato? (s/n): ');
      if (resp.toLowerCase() === 's') {
        const pos = Number(await rl.question('Posición (1-5): ')) as 1 | 2 | 3 | 4 | 5;
        const color = (await rl.question(`Color (${COLORES.join(', ')}): `)) as Color;
        const pais = (await rl.question(`País (${PAISES.join(', ')}): `)) as Pais;
        const comida = (await rl.question(`Comida (${COMIDAS.join(', ')}): `)) as Comida;
        const bebida = (await rl.question(`Bebida (${BEBIDAS.join(', ')}): `)) as Bebida;
        state = intentarAdivinar(state, 'A', { posicion: pos, color, pais, comida, bebida });
      } else {
        state = pasarTurnoODeduccion(state, 'A');
      }
      if (!state.ganador && !state.deduccionListos.B) {
        state = ejecutarTurnoIA(state, 'B', 'dificil');
        console.log('IA:', state.historial[state.historial.length - 1]);
      }
      continue;
    }

    if (state.turno === 'B') {
      state = ejecutarTurnoIA(state, 'B', 'dificil');
      console.log('\n[Turno IA]:', state.historial[state.historial.length - 1]);
      continue;
    }

    console.log(`\n=== TU TURNO (Fase ${state.fase}) ===`);
    console.log('Tus pistas recibidas:', state.A.pistas.map((p) => `#${p.pregunta.id}: ${p.respuesta}`).join(' | ') || 'Ninguna aún');
    console.log('\nTus preguntas disponibles:');
    state.A.manoIds.forEach((id) => {
      const q = PREGUNTAS.find((p) => p.id === id)!;
      console.log(`  [${q.id}] ${q.texto}`);
    });

    const opcion = await rl.question('\nEscribe el ID de pregunta, "adivinar", "cambiar" o "pista" (ayuda lógica): ');

    if (opcion === 'pista') {
      const grid = deducirTablero(state.A.pistas, 'avanzado');
      console.log('Casas donde aún puede estar el Gato:', [0, 1, 2, 3, 4].filter((h) => grid[h].mascota['Gato']).map((h) => h + 1));
    } else if (opcion === 'adivinar') {
      const pos = Number(await rl.question('Posición (1-5): ')) as 1 | 2 | 3 | 4 | 5;
      const color = (await rl.question(`Color (${COLORES.join(', ')}): `)) as Color;
      const pais = (await rl.question(`País (${PAISES.join(', ')}): `)) as Pais;
      const comida = (await rl.question(`Comida (${COMIDAS.join(', ')}): `)) as Comida;
      const bebida = (await rl.question(`Bebida (${BEBIDAS.join(', ')}): `)) as Bebida;
      state = intentarAdivinar(state, 'A', { posicion: pos, color, pais, comida, bebida });
      console.log(state.historial[state.historial.length - 1]);
    } else if (opcion === 'cambiar') {
      const disp = obtenerPreguntasIntercambiablesRival(state, 'A');
      if (disp.length === 0) {
        console.log('No hay preguntas disponibles para intercambiar.');
      } else {
        const darId = state.A.manoIds[0] ?? -1;
        state = intercambiarPregunta(state, 'A', darId, disp[0].id);
        console.log(state.historial[state.historial.length - 1]);
      }
    } else {
      const id = Number(opcion);
      if (state.A.manoIds.includes(id)) {
        state = hacerPregunta(state, 'A', id);
        console.log('->', state.historial[state.historial.length - 1]);
      } else {
        console.log('ID inválido.');
      }
    }
  }

  console.log('\nCartón real de la IA:');
  console.table(state.B.carton.casas);
  rl.close();
}

// Cambia a jugarContraIA() si quieres jugar tú mismo en consola
const modo = process.argv[2];
if (modo === 'jugar') {
  jugarContraIA();
} else {
  simularIAvsIA('dificil', 'medio');
}
