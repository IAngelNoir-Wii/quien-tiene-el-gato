import { useEffect, useState } from 'react';
import { ArrowLeftRight, Bot, Eye, HelpCircle, Network, Table2 } from 'lucide-react';
import { PREGUNTAS } from '../data/questions';
import { DificultadIA, decidirTurnoIA } from '../engine/ai';
import {
  NotasTablero,
  crearNotasIniciales,
  deducirTablero,
  extraerSolucionGato,
} from '../engine/deduction';
import { IntentoGato } from '../engine/evaluator';
import {
  EstadoPartida,
  hacerPregunta,
  iniciarPartida1v1,
  intentarAdivinar,
  intercambiarPregunta,
  obtenerPreguntasIntercambiablesRival,
  pasarTurnoODeduccion,
  puedeAdivinarAhora,
} from '../engine/gameLoop';
import { registrarVictoriaIA } from '../firebase/rankings';
import { CalleCasas } from './CalleCasas';
import { BotonAdivinar, CarruselPreguntas } from './CarruselPreguntas';
import { HojaNotas } from './HojaNotas';
import { ModalAdivinar } from './ModalAdivinar';
import { EnlaceMapa, NodoMapa, TableroNodos } from './TableroNodos';
import { VictoriaOverlay } from './VictoriaOverlay';
import { resumenVisualPregunta } from './visualCatalog';

interface Props {
  uid: string;
  onSalir: () => void;
}

export function PartidaIA({ uid, onSalir }: Props) {
  const [dificultad, setDificultad] = useState<DificultadIA>('medio');
  const [state, setState] = useState<EstadoPartida>(() => iniciarPartida1v1());
  const [notas, setNotas] = useState<NotasTablero>(() => crearNotasIniciales());
  const [nodos, setNodos] = useState<NodoMapa[]>([]);
  const [enlaces, setEnlaces] = useState<EnlaceMapa[]>([]);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [intentoInicial, setIntentoInicial] = useState<IntentoGato | null>(null);
  const [mostrarVictoria, setMostrarVictoria] = useState(false);
  const [modoCambio, setModoCambio] = useState(false);
  const [darId, setDarId] = useState<number | null>(null);
  const [victoriaGuardada, setVictoriaGuardada] = useState(false);
  const [tabPistas, setTabPistas] = useState<'mias' | 'rival'>('mias');
  const [herramienta, setHerramienta] = useState<'tabla' | 'nodos'>('tabla');

  function reiniciar(dif: DificultadIA) {
    setDificultad(dif);
    setState(iniciarPartida1v1());
    setNotas(crearNotasIniciales());
    setNodos([]);
    setEnlaces([]);
    setIntentoInicial(null);
    setModoCambio(false);
    setDarId(null);
    setVictoriaGuardada(false);
    setMostrarVictoria(false);
  }

  useEffect(() => {
    if (state.ganador) {
      setMostrarVictoria(true);
      if (state.ganador === 'A' && !victoriaGuardada) {
        setVictoriaGuardada(true);
        registrarVictoriaIA(uid, dificultad).catch(() => {});
      }
      return;
    }

    const esTurnoIA =
      (state.subEstado === 'TURNOS' && state.turno === 'B') ||
      ((state.subEstado === 'DEDUCCION_1' || state.subEstado === 'DEDUCCION_2') &&
        !state.deduccionListos.B);

    if (!esTurnoIA) return;

    const timer = setTimeout(() => {
      setState((prev) => {
        if (prev.ganador) return prev;
        if (prev.subEstado === 'DEDUCCION_1' || prev.subEstado === 'DEDUCCION_2') {
          const niv = dificultad === 'facil' ? 'basico' : dificultad === 'medio' ? 'medio' : 'avanzado';
          const sol = extraerSolucionGato(deducirTablero(prev.B.pistas, niv));
          return sol ? intentarAdivinar(prev, 'B', sol) : pasarTurnoODeduccion(prev, 'B');
        }

        const disponibles = obtenerPreguntasIntercambiablesRival(prev, 'B');
        const accion = decidirTurnoIA({
          dificultad,
          pistasObtenidas: prev.B.pistas,
          manoIA: prev.B.manoIds.map((id) => PREGUNTAS.find((q) => q.id === id)!),
          puedeIntercambiar: !prev.yaCambioEnTurno && disponibles.length > 0,
          puedeAdivinar: puedeAdivinarAhora(prev),
          preguntasRivalDisponibles: disponibles,
        });

        if (accion.tipo === 'ADIVINAR') return intentarAdivinar(prev, 'B', accion.intento);
        if (accion.tipo === 'INTERCAMBIAR') {
          return intercambiarPregunta(prev, 'B', accion.darPreguntaId, accion.pedirPreguntaId);
        }
        if (prev.B.manoIds.includes(accion.preguntaId)) {
          return hacerPregunta(prev, 'B', accion.preguntaId);
        }
        // Red de seguridad: si aún tiene preguntas en mano, hace la primera en vez de pasar turno
        // (pasar con preguntas pendientes deja el turno en la IA y la partida se traba)
        if (prev.B.manoIds.length > 0) {
          return hacerPregunta(prev, 'B', prev.B.manoIds[0]);
        }
        return pasarTurnoODeduccion(prev, 'B');
      });
    }, 650);

    return () => clearTimeout(timer);
  }, [state, dificultad, uid, victoriaGuardada]);

  const disponiblesCambio = obtenerPreguntasIntercambiablesRival(state, 'A');
  const esMiTurno = state.subEstado === 'TURNOS' && state.turno === 'A' && !state.ganador;
  const enDeduccion =
    (state.subEstado === 'DEDUCCION_1' || state.subEstado === 'DEDUCCION_2') &&
    !state.deduccionListos.A &&
    !state.ganador;

  // No se puede adivinar durante los turnos de la Fase 1
  const puedeAdivinar = puedeAdivinarAhora(state) && (esMiTurno || enDeduccion);

  const ultimaPistaIA = state.B.pistas[state.B.pistas.length - 1];
  const ultimoEventoIA = [...state.historial].reverse().find((h) => h.includes(' B ') || h.startsWith('B '));
  const sinCartasEnMano = state.A.manoIds.length === 0 && !(state.fase === 3 && disponiblesCambio.length > 0);
  const casaGatoRival = state.B.carton.casas.find((c) => c.mascota === 'Gato');

  // Lo que muestra el carrusel: tu mano; si está vacía en Fase 3, las preguntas que puedes pedir a la IA
  const manoA = state.A.manoIds.map((id) => PREGUNTAS.find((p) => p.id === id)!);
  const preguntasCarrusel = manoA.length > 0 ? manoA : state.fase === 3 ? disponiblesCambio : [];

  function abrirAdivinar() {
    setIntentoInicial(null);
    setModalAbierto(true);
  }

  function elegirPregunta(id: number) {
    if (state.A.manoIds.length === 0 && state.fase === 3) {
      setState((s) => intercambiarPregunta(s, 'A', -1, id));
    } else if (modoCambio && state.fase < 3) {
      setDarId(id);
    } else {
      setState((s) => hacerPregunta(s, 'A', id));
    }
  }

  const listaPistas = tabPistas === 'mias' ? state.A.pistas : state.B.pistas;

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="flex items-center gap-3">
          <Bot className="h-6 w-6 text-amber-400" />
          <div>
            <h2 className="font-bold text-white">Práctica 1 vs IA</h2>
            <p className="text-xs text-slate-400">
              Fase {state.fase} ·{' '}
              {state.subEstado === 'TURNOS' ? (state.turno === 'A' ? 'Tu turno' : 'IA pensando...') : state.subEstado}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['facil', 'medio', 'dificil'] as DificultadIA[]).map((d) => (
            <button
              key={d}
              onClick={() => reiniciar(d)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                dificultad === d
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              {d}
            </button>
          ))}
          <button
            onClick={onSalir}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800"
          >
            Volver al Lobby
          </button>
        </div>
      </div>

      {/* Última acción de la IA */}
      {ultimoEventoIA && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-sky-200">
            <Eye className="h-4 w-4 shrink-0 text-sky-400" />
            <span>
              <strong>Última acción de la IA:</strong>{' '}
              {ultimaPistaIA
                ? `Te preguntó "${ultimaPistaIA.pregunta.texto}" → Respondiste: ${ultimaPistaIA.respuesta}`
                : ultimoEventoIA}
            </span>
          </div>
          <span className="text-[11px] text-sky-400">Preguntas de la IA: {state.B.pistas.length}</span>
        </div>
      )}

      {/* Aviso de deducción: solo "continuar"; adivinar está en el CTA de abajo */}
      {enDeduccion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/50 bg-indigo-500/10 p-4">
          <div>
            <h4 className="font-bold text-indigo-200">Momento de Deducción (Fin de Fase {state.fase})</h4>
            <p className="text-xs text-slate-300">
              Revisa tus pistas o el mapa de nodos. Puedes adivinar ahora o continuar a la siguiente fase.
            </p>
          </div>
          <button
            onClick={() => setState((s) => pasarTurnoODeduccion(s, 'A'))}
            className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-semibold hover:bg-slate-700"
          >
            Continuar a Fase {state.fase + 1}
          </button>
        </div>
      )}

      {/* Cartón compacto */}
      <CalleCasas carton={state.A.carton} titulo="Tu cartón secreto (la IA intenta adivinarlo)" />
      {state.ganador && <CalleCasas carton={state.B.carton} titulo="Cartón de la IA (revelado)" />}

      {/* Zona central: turno + carrusel + CTA */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-white">
              {esMiTurno ? '🟢 Tu turno' : enDeduccion ? 'Momento de deducción' : '⏳ Turno de la IA'}
            </h3>
            <p className="text-xs text-slate-400">
              Fase {state.fase} · {state.A.manoIds.length} preguntas en mano · Reserva {state.reservaIds.length}
            </p>
            {state.fase === 1 && state.subEstado === 'TURNOS' && (
              <p className="text-[11px] text-amber-300/80">Podrás adivinar al terminar la Fase 1.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {esMiTurno && !state.yaCambioEnTurno && disponiblesCambio.length > 0 && state.fase < 3 && (
              <button
                onClick={() => {
                  setModoCambio(!modoCambio);
                  setDarId(null);
                }}
                className={`flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                  modoCambio ? 'bg-purple-600 text-white' : 'border border-slate-700 bg-slate-800 text-slate-200'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {modoCambio ? 'Cancelar cambio' : 'Cambiar pregunta'}
              </button>
            )}
            {esMiTurno && sinCartasEnMano && (
              <button
                onClick={() => setState((s) => pasarTurnoODeduccion(s, 'A'))}
                className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold hover:bg-slate-700"
              >
                Pasar turno
              </button>
            )}
            <BotonAdivinar disabled={!puedeAdivinar} onClick={abrirAdivinar} />
          </div>
        </div>

        {modoCambio && state.fase < 3 && (
          <p className="rounded-lg bg-purple-500/15 p-2 text-xs text-purple-200">
            {darId === null
              ? '1) Selecciona una pregunta de tu mano para entregar a la IA (no pierdes el turno):'
              : '2) Confirma para cambiarla por una carta aleatoria de la IA:'}
            {darId !== null && (
              <button
                onClick={() => {
                  const rand = disponiblesCambio[Math.floor(Math.random() * disponiblesCambio.length)];
                  setState((s) => intercambiarPregunta(s, 'A', darId, rand.id));
                  setModoCambio(false);
                  setDarId(null);
                }}
                className="ml-2 rounded bg-purple-600 px-2 py-0.5 font-bold text-white"
              >
                Confirmar intercambio
              </button>
            )}
          </p>
        )}

        {state.fase === 3 && state.A.manoIds.length === 0 && esMiTurno && (
          <p className="text-xs text-amber-300">
            Fase 3: elige una pregunta que tuvo la IA para pedirla y hacerla en este turno.
          </p>
        )}

        <CarruselPreguntas
          preguntas={preguntasCarrusel}
          habilitado={esMiTurno}
          seleccionadaId={darId}
          onElegir={elegirPregunta}
          vacio={
            esMiTurno
              ? 'Sin preguntas disponibles en esta fase: pasa turno o intenta adivinar.'
              : enDeduccion
                ? 'Ya terminaste tus preguntas: puedes adivinar o continuar a la siguiente fase.'
                : 'Ya hiciste todas tus preguntas. Esperando a que la IA termine las suyas…'
          }
        />
      </div>

      {/* Pistas */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-white">
            <HelpCircle className="h-4 w-4 text-emerald-400" /> Pistas
          </h3>
          <div className="flex gap-1 text-[11px]">
            <button
              onClick={() => setTabPistas('mias')}
              className={`rounded px-2 py-0.5 font-semibold ${tabPistas === 'mias' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              Mías ({state.A.pistas.length})
            </button>
            <button
              onClick={() => setTabPistas('rival')}
              className={`rounded px-2 py-0.5 font-semibold ${tabPistas === 'rival' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              IA ({state.B.pistas.length})
            </button>
          </div>
        </div>

        <div className="grid max-h-56 gap-1.5 overflow-y-auto text-xs sm:grid-cols-2 lg:grid-cols-3">
          {listaPistas.length === 0 && <p className="text-slate-500">Sin preguntas registradas aún.</p>}
          {[...listaPistas].reverse().map((p, idx) => (
            <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950/80 p-2">
              <div className="font-semibold text-amber-300">{resumenVisualPregunta(p.pregunta, p.respuesta)}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                #{p.pregunta.id} {p.pregunta.texto}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Herramientas de deducción */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <button
            onClick={() => setHerramienta('tabla')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
              herramienta === 'tabla' ? 'bg-indigo-600 text-white' : 'border border-slate-800 bg-slate-900 text-slate-400'
            }`}
          >
            <Table2 className="h-4 w-4" /> Hoja de Deducción
          </button>
          <button
            onClick={() => setHerramienta('nodos')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
              herramienta === 'nodos' ? 'bg-indigo-600 text-white' : 'border border-slate-800 bg-slate-900 text-slate-400'
            }`}
          >
            <Network className="h-4 w-4" /> Mapa de Conexiones (Nodos)
          </button>
        </div>

        {herramienta === 'tabla' ? (
          <HojaNotas
            notas={notas}
            onChange={setNotas}
            onProponerCasa={
              puedeAdivinar
                ? (casa) => {
                    setIntentoInicial(casa);
                    setModalAbierto(true);
                  }
                : undefined
            }
          />
        ) : (
          <TableroNodos
            nodos={nodos}
            enlaces={enlaces}
            onChangeNodos={setNodos}
            onChangeEnlaces={setEnlaces}
          />
        )}
      </div>

      <ModalAdivinar
        abierto={modalAbierto}
        inicial={intentoInicial}
        onCerrar={() => {
          setModalAbierto(false);
          setIntentoInicial(null);
        }}
        onConfirmar={(intento: IntentoGato) => {
          setModalAbierto(false);
          setIntentoInicial(null);
          setState((s) => intentarAdivinar(s, 'A', intento));
        }}
      />

      <VictoriaOverlay
        visible={mostrarVictoria}
        gane={state.ganador === 'A'}
        titulo={state.ganador === 'A' ? '¡Encontraste al Gato!' : 'La IA se adelantó'}
        subtitulo={state.historial[state.historial.length - 1] ?? ''}
        casaGato={casaGatoRival}
        onCerrar={() => setMostrarVictoria(false)}
        onReiniciar={() => reiniciar(dificultad)}
      />
    </div>
  );
}
