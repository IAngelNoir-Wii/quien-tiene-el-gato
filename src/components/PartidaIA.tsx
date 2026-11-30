import { useEffect, useState } from 'react';
import { ArrowLeftRight, Bot, Eye, HelpCircle, Network, Sparkles, Table2 } from 'lucide-react';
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
} from '../engine/gameLoop';
import { registrarVictoriaIA } from '../firebase/rankings';
import { CalleCasas } from './CalleCasas';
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
          preguntasRivalDisponibles: disponibles,
        });

        if (accion.tipo === 'ADIVINAR') return intentarAdivinar(prev, 'B', accion.intento);
        if (accion.tipo === 'INTERCAMBIAR') {
          return intercambiarPregunta(prev, 'B', accion.darPreguntaId, accion.pedirPreguntaId);
        }
        if (prev.B.manoIds.includes(accion.preguntaId)) {
          return hacerPregunta(prev, 'B', accion.preguntaId);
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

  const ultimaPistaIA = state.B.pistas[state.B.pistas.length - 1];
  const ultimoEventoIA = [...state.historial].reverse().find((h) => h.includes(' B ') || h.startsWith('B '));
  const sinCartasEnMano = state.A.manoIds.length === 0 && !(state.fase === 3 && disponiblesCambio.length > 0);
  const casaGatoRival = state.B.carton.casas.find((c) => c.mascota === 'Gato');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="flex items-center gap-3">
          <Bot className="h-6 w-6 text-amber-400" />
          <div>
            <h2 className="font-bold text-white">Práctica 1 vs IA</h2>
            <p className="text-xs text-slate-400">
              Fase {state.fase} · {state.subEstado === 'TURNOS' ? (state.turno === 'A' ? 'Tu turno' : 'IA pensando...') : state.subEstado}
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

      {enDeduccion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/50 bg-indigo-500/10 p-4">
          <div>
            <h4 className="font-bold text-indigo-200">Momento de Deducción (Fin de Fase {state.fase})</h4>
            <p className="text-xs text-slate-300">
              Revisa tus pistas con íconos o el mapa de nodos antes de pasar a la siguiente fase.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setIntentoInicial(null); setModalAbierto(true); }}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              ¡Adivinar ahora!
            </button>
            <button
              onClick={() => setState((s) => pasarTurnoODeduccion(s, 'A'))}
              className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-semibold"
            >
              Continuar a Fase {state.fase + 1}
            </button>
          </div>
        </div>
      )}

      <CalleCasas carton={state.A.carton} titulo="Tu Cartón Secreto (La IA intenta adivinarlo)" />

      {state.ganador && (
        <CalleCasas carton={state.B.carton} titulo="Cartón de la IA (Revelado)" />
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 lg:col-span-2">
          {sinCartasEnMano ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-emerald-300">Todas tus preguntas de esta fase respondidas</h3>
                  <p className="text-xs text-slate-400">Resumen visual de tus pistas por íconos</p>
                </div>
                <div className="flex gap-2">
                  {esMiTurno && (
                    <button
                      onClick={() => setState((s) => pasarTurnoODeduccion(s, 'A'))}
                      className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-700"
                    >
                      Pasar turno
                    </button>
                  )}
                  {(esMiTurno || enDeduccion) && (
                    <button
                      onClick={() => { setIntentoInicial(null); setModalAbierto(true); }}
                      className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Adivinar Gato
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {state.A.pistas.map((p, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-100"
                  >
                    {resumenVisualPregunta(p.pregunta, p.respuesta)}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-white">
                  Tus Preguntas ({state.A.manoIds.length}) · Reserva: {state.reservaIds.length}
                </h3>
                <div className="flex gap-2">
                  {esMiTurno && !state.yaCambioEnTurno && disponiblesCambio.length > 0 && state.fase < 3 && (
                    <button
                      onClick={() => { setModoCambio(!modoCambio); setDarId(null); }}
                      className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        modoCambio ? 'bg-purple-600 text-white' : 'border border-slate-700 bg-slate-800 text-slate-200'
                      }`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      {modoCambio ? 'Cancelar cambio' : 'Cambiar pregunta'}
                    </button>
                  )}
                  {(esMiTurno || enDeduccion) && (
                    <button
                      onClick={() => { setIntentoInicial(null); setModalAbierto(true); }}
                      className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Adivinar Gato
                    </button>
                  )}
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
                <div className="space-y-2">
                  <p className="text-xs text-amber-300">
                    Fase 3: elige una pregunta que tuvo la IA para pedirla y hacerla en este turno:
                  </p>
                  <div className="grid max-h-56 gap-1.5 overflow-y-auto sm:grid-cols-2">
                    {disponiblesCambio.map((q) => (
                      <button
                        key={q.id}
                        onClick={() => setState((s) => intercambiarPregunta(s, 'A', -1, q.id))}
                        className="rounded-xl border border-purple-700/60 bg-purple-950/30 p-2 text-left text-xs hover:bg-purple-900/40"
                      >
                        <div className="font-bold text-purple-300">{resumenVisualPregunta(q)}</div>
                        <div className="mt-0.5 text-[11px] text-slate-300">{q.texto}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
                {state.A.manoIds.map((id) => {
                  const q = PREGUNTAS.find((p) => p.id === id)!;
                  return (
                    <button
                      key={id}
                      disabled={!esMiTurno}
                      onClick={() => {
                        if (modoCambio && state.fase < 3) setDarId(id);
                        else setState((s) => hacerPregunta(s, 'A', id));
                      }}
                      className={`rounded-xl border p-2.5 text-left text-xs transition ${
                        darId === id
                          ? 'border-purple-400 bg-purple-500/20'
                          : esMiTurno
                            ? 'border-slate-700 bg-slate-950/70 hover:border-amber-400'
                            : 'cursor-not-allowed border-slate-800 bg-slate-950/30 opacity-50'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-amber-400">
                        <span>#{q.id}</span>
                        <span>{resumenVisualPregunta(q)}</span>
                      </div>
                      <div className="text-slate-200">{q.texto}</div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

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

          <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
            {(tabPistas === 'mias' ? state.A.pistas : state.B.pistas).length === 0 && (
              <p className="text-slate-500">Sin preguntas registradas aún.</p>
            )}
            {[...(tabPistas === 'mias' ? state.A.pistas : state.B.pistas)].reverse().map((p, idx) => (
              <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950/80 p-2">
                <div className="font-semibold text-amber-300">
                  {resumenVisualPregunta(p.pregunta, p.respuesta)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">#{p.pregunta.id} {p.pregunta.texto}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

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
            onProponerCasa={(casa) => {
              setIntentoInicial(casa);
              setModalAbierto(true);
            }}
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
        onCerrar={() => { setModalAbierto(false); setIntentoInicial(null); }}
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