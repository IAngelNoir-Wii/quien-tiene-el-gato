import { useEffect, useState } from 'react';
import { Copy, Eye, Network, Play, Sparkles, Table2, Users } from 'lucide-react';
import { Carton } from '../data/catalog';
import { PREGUNTAS } from '../data/questions';
import { NotasTablero, crearNotasIniciales } from '../engine/deduction';
import { IntentoGato } from '../engine/evaluator';
import { Lado } from '../engine/gameLoop';
import { registrarResultado1v1o2v2, registrarResultado1v5 } from '../firebase/rankings';
import {
  enviarAdivinanzaOnline,
  enviarPreguntaOnline,
  intercambiarPreguntaOnline,
  pasarDeduccionOnline,
  tomarReserva1v5,
} from '../firebase/roomActions';
import {
  MensajeChat,
  SalaDoc,
  actualizarNotasEquipo,
  asegurarMiCartonSecreto,
  iniciarSala,
  resolverPendienteConMiCarton,
  suscribirChat,
  suscribirNotasEquipo,
  suscribirSala,
} from '../firebase/rooms';
import { CalleCasas } from './CalleCasas';
import { ChatPanel } from './ChatPanel';
import { HojaNotas } from './HojaNotas';
import { ModalAdivinar } from './ModalAdivinar';
import { EnlaceMapa, NodoMapa, TableroNodos } from './TableroNodos';
import { VictoriaOverlay } from './VictoriaOverlay';
import { resumenVisualPregunta } from './visualCatalog';

interface Props {
  codigo: string;
  miUid: string;
  miNombre: string;
  onSalir: () => void;
}

export function SalaOnline({ codigo, miUid, miNombre, onSalir }: Props) {
  const [sala, setSala] = useState<SalaDoc | null>(null);
  const [miCarton, setMiCarton] = useState<Carton | null>(null);
  const [notas, setNotas] = useState<NotasTablero>(() => crearNotasIniciales());
  const [nodos, setNodos] = useState<NodoMapa[]>([]);
  const [enlaces, setEnlaces] = useState<EnlaceMapa[]>([]);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [intentoInicial, setIntentoInicial] = useState<IntentoGato | null>(null);
  const [mostrarVictoria, setMostrarVictoria] = useState(false);
  const [rankingGuardado, setRankingGuardado] = useState(false);
  const [tabPistas, setTabPistas] = useState<'mias' | 'rival'>('mias');
  const [herramienta, setHerramienta] = useState<'tabla' | 'nodos'>('tabla');

  useEffect(() => {
    const unsubSala = suscribirSala(codigo, setSala);
    const unsubChat = suscribirChat(codigo, setMensajes);
    return () => {
      unsubSala();
      unsubChat();
    };
  }, [codigo]);

  const miJugador = sala?.jugadores[miUid];
  const miEquipo = miJugador?.equipo;

  useEffect(() => {
    if (!sala || sala.status !== 'playing') return;
    if ((sala.modo === '1v1' || sala.modo === '2v2') && (miEquipo === 'A' || miEquipo === 'B')) {
      return suscribirNotasEquipo(codigo, miEquipo, setNotas);
    }
  }, [codigo, sala?.status, sala?.modo, miEquipo]);

  useEffect(() => {
    if (!sala || sala.status !== 'playing') return;

    if ((sala.modo === '1v1' || sala.modo === '2v2') && (miEquipo === 'A' || miEquipo === 'B')) {
      const owners = Object.values(sala.jugadores)
        .filter((j) => j.equipo === miEquipo)
        .map((j) => j.uid);
      asegurarMiCartonSecreto(codigo, miEquipo, owners).then(setMiCarton);
    } else if (sala.modo === '1v5' && sala.game1v5) {
      if (sala.game1v5.designadoUid === miUid) {
        asegurarMiCartonSecreto(codigo, `round_${sala.game1v5.ronda}`, [miUid]).then(setMiCarton);
      } else {
        setMiCarton(null);
      }
    }
  }, [codigo, sala?.status, sala?.modo, sala?.game1v5?.ronda, sala?.game1v5?.designadoUid, miEquipo, miUid]);

  useEffect(() => {
    if (!sala || !sala.pendiente || !miCarton) return;

    const p = sala.pendiente;
    if ((sala.modo === '1v1' || sala.modo === '2v2') && (miEquipo === 'A' || miEquipo === 'B')) {
      const soyObjetivo = p.deLado !== miEquipo;
      const owners = Object.values(sala.jugadores)
        .filter((j) => j.equipo === miEquipo)
        .map((j) => j.uid)
        .sort();
      if (soyObjetivo && owners[0] === miUid) {
        resolverPendienteConMiCarton(sala, miCarton);
      }
    } else if (sala.modo === '1v5' && sala.game1v5?.designadoUid === miUid) {
      resolverPendienteConMiCarton(sala, miCarton);
    }
  }, [sala, miCarton, miEquipo, miUid]);

  useEffect(() => {
    if (!sala || sala.status !== 'finished') return;
    setMostrarVictoria(true);
    if (rankingGuardado || sala.hostUid !== miUid) return;
    setRankingGuardado(true);

    if ((sala.modo === '1v1' || sala.modo === '2v2') && sala.game2Lados?.ganador) {
      const winSide = sala.game2Lados.ganador;
      const ganadores = Object.values(sala.jugadores).filter((j) => j.equipo === winSide).map((j) => j.uid);
      const perdedores = Object.values(sala.jugadores).filter((j) => j.equipo !== winSide).map((j) => j.uid);
      registrarResultado1v1o2v2(sala.modo, ganadores, perdedores).catch(() => {});
    } else if (sala.modo === '1v5' && sala.game1v5) {
      registrarResultado1v5(sala.game1v5.scores).catch(() => {});
    }
  }, [sala, miUid, rankingGuardado]);

  if (!sala) {
    return <div className="p-8 text-center text-slate-400">Cargando sala {codigo}...</div>;
  }

  const listaJugadores = Object.values(sala.jugadores);

  function actualizarNotas(nuevas: NotasTablero) {
    setNotas(nuevas);
    if ((sala?.modo === '1v1' || sala?.modo === '2v2') && (miEquipo === 'A' || miEquipo === 'B')) {
      actualizarNotasEquipo(codigo, miEquipo, nuevas);
    }
  }

  const ganePartida =
    sala.modo === '1v5' && sala.game1v5
      ? Object.entries(sala.game1v5.scores).sort((a, b) => b[1] - a[1])[0]?.[0] === miUid
      : sala.game2Lados?.ganador === miEquipo;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-indigo-400" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-white">Sala {sala.codigo}</h2>
              <button
                onClick={() => navigator.clipboard.writeText(sala.codigo)}
                className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] hover:bg-slate-700"
              >
                <Copy className="inline h-3 w-3" /> Copiar
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Modo {sala.modo.toUpperCase()} · Jugadores: {listaJugadores.length}/{sala.capacidad}
            </p>
          </div>
        </div>
        <button
          onClick={onSalir}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800"
        >
          Volver al Lobby
        </button>
      </div>

      {sala.status === 'waiting' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h3 className="mb-3 font-bold text-white">Jugadores conectados</h3>
            <div className="space-y-2">
              {listaJugadores.map((j) => (
                <div
                  key={j.uid}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm"
                >
                  <span>{j.nombre}</span>
                  <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-xs font-semibold text-indigo-300">
                    {j.equipo === 'FFA' ? 'Todos' : `Equipo ${j.equipo}`}
                  </span>
                </div>
              ))}
            </div>
            {sala.hostUid === miUid && (
              <button
                disabled={listaJugadores.length < sala.capacidad}
                onClick={() => iniciarSala(sala)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
              >
                <Play className="h-4 w-4" />
                {listaJugadores.length < sala.capacidad
                  ? `Esperando jugadores (${listaJugadores.length}/${sala.capacidad})`
                  : 'Iniciar Partida'}
              </button>
            )}
          </div>
          <ChatPanel
            codigoSala={codigo}
            miUid={miUid}
            miNombre={miNombre}
            miEquipo={miEquipo}
            mensajes={mensajes}
            es2v2={sala.modo === '2v2'}
          />
        </div>
      )}

      {(sala.status === 'playing' || sala.status === 'finished') &&
        (sala.modo === '1v1' || sala.modo === '2v2') &&
        sala.game2Lados &&
        (() => {
          const g = sala.game2Lados;
          const lado = (miEquipo === 'B' ? 'B' : 'A') as Lado;
          const rival: Lado = lado === 'A' ? 'B' : 'A';
          const esMiTurno = g.subEstado === 'TURNOS' && g.turno === lado && !sala.pendiente && sala.status === 'playing';
          const enDeduccion =
            (g.subEstado === 'DEDUCCION_1' || g.subEstado === 'DEDUCCION_2') &&
            !g.deduccionListos[lado] &&
            sala.status === 'playing';
          const disponiblesFase3 = g[rival].usadasIds.filter(
            (id) => !g[lado].usadasIds.includes(id) && !g[lado].manoIds.includes(id)
          );
          const ultimaPistaRival = g[rival].pistas[g[rival].pistas.length - 1];
          const sinCartas = g[lado].manoIds.length === 0 && !(g.fase === 3 && disponiblesFase3.length > 0);

          return (
            <div className="space-y-4">
              {ultimaPistaRival && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-sky-200">
                    <Eye className="h-4 w-4 shrink-0 text-sky-400" />
                    <span>
                      <strong>Última pregunta del rival:</strong> "{ultimaPistaRival.pregunta.texto}" →{' '}
                      <strong className="text-amber-300">{ultimaPistaRival.respuesta}</strong>
                    </span>
                  </div>
                  <span className="text-[11px] text-sky-400">Preguntas del rival: {g[rival].pistas.length}</span>
                </div>
              )}

              {miCarton && (
                <CalleCasas
                  carton={miCarton}
                  titulo={`Cartón Secreto de tu Equipo (${lado})`}
                />
              )}

              {enDeduccion && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/50 bg-indigo-500/10 p-4">
                  <div className="text-sm font-semibold text-indigo-200">
                    Momento de Deducción (Fin de Fase {g.fase})
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setIntentoInicial(null); setModalAbierto(true); }}
                      className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                    >
                      Adivinar Gato
                    </button>
                    <button
                      onClick={() => pasarDeduccionOnline(sala, lado)}
                      className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold"
                    >
                      Seguir a Fase {g.fase + 1}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 lg:col-span-2">
                  {sinCartas ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-emerald-300">Preguntas completadas en esta fase</h3>
                          <p className="text-xs text-slate-400">Resumen visual con íconos</p>
                        </div>
                        <div className="flex gap-2">
                          {esMiTurno && (
                            <button
                              onClick={() => pasarDeduccionOnline(sala, lado)}
                              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold"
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
                        {g[lado].pistas.map((p, idx) => (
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
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-bold text-white">
                          Fase {g.fase} · {esMiTurno ? '🟢 Turno de tu equipo' : `⏳ Turno de Equipo ${g.turno}`}
                        </div>
                        {(esMiTurno || enDeduccion) && (
                          <button
                            onClick={() => { setIntentoInicial(null); setModalAbierto(true); }}
                            className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                          >
                            <Sparkles className="h-3.5 w-3.5" /> Adivinar Gato
                          </button>
                        )}
                      </div>

                      <div className="grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2">
                        {g[lado].manoIds.map((id) => {
                          const q = PREGUNTAS.find((p) => p.id === id)!;
                          return (
                            <button
                              key={id}
                              disabled={!esMiTurno}
                              onClick={() => enviarPreguntaOnline(codigo, lado, miUid, id)}
                              className="rounded-xl border border-slate-700 bg-slate-950/70 p-2.5 text-left text-xs hover:border-amber-400 disabled:opacity-40"
                            >
                              <div className="mb-1 flex justify-between text-[11px] font-bold text-amber-400">
                                <span>#{q.id}</span>
                                <span>{resumenVisualPregunta(q)}</span>
                              </div>
                              {q.texto}
                            </button>
                          );
                        })}
                        {g.fase === 3 && g[lado].manoIds.length === 0 && esMiTurno &&
                          disponiblesFase3.map((id) => {
                            const q = PREGUNTAS.find((p) => p.id === id)!;
                            return (
                              <button
                                key={id}
                                onClick={() => intercambiarPreguntaOnline(sala, lado, -1, id)}
                                className="rounded-xl border border-purple-700/60 bg-purple-950/30 p-2 text-left text-xs"
                              >
                                <div className="font-bold text-purple-300">{resumenVisualPregunta(q)}</div>
                                Pedir #{q.id}: {q.texto}
                              </button>
                            );
                          })}
                      </div>
                    </>
                  )}

                  <div className="border-t border-slate-800 pt-2">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px]">
                      <button
                        onClick={() => setTabPistas('mias')}
                        className={`rounded px-2 py-0.5 font-semibold ${tabPistas === 'mias' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                      >
                        Mis pistas ({g[lado].pistas.length})
                      </button>
                      <button
                        onClick={() => setTabPistas('rival')}
                        className={`rounded px-2 py-0.5 font-semibold ${tabPistas === 'rival' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                      >
                        Qué preguntó el rival ({g[rival].pistas.length})
                      </button>
                    </div>
                    <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
                      {[...(tabPistas === 'mias' ? g[lado].pistas : g[rival].pistas)].reverse().map((p, i) => (
                        <div key={i} className="text-slate-300">
                          <span className="font-semibold text-amber-300">{resumenVisualPregunta(p.pregunta, p.respuesta)}</span>{' '}
                          <span className="text-slate-500">· #{p.pregunta.id} {p.pregunta.texto}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <ChatPanel
                  codigoSala={codigo}
                  miUid={miUid}
                  miNombre={miNombre}
                  miEquipo={miEquipo}
                  mensajes={mensajes}
                  es2v2={sala.modo === '2v2'}
                />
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
                    <Network className="h-4 w-4" /> Mapa de Nodos
                  </button>
                </div>

                {herramienta === 'tabla' ? (
                  <HojaNotas
                    notas={notas}
                    onChange={actualizarNotas}
                    onProponerCasa={(casa) => {
                      setIntentoInicial(casa);
                      setModalAbierto(true);
                    }}
                    subtitulo={sala.modo === '2v2' ? 'Notas compartidas en tiempo real con tu compañero' : undefined}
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
                  enviarAdivinanzaOnline(codigo, lado, miUid, intento);
                }}
              />
            </div>
          );
        })()}

      {(sala.status === 'playing' || sala.status === 'finished') && sala.modo === '1v5' && sala.game1v5 && (
        (() => {
          const g = sala.game1v5;
          const soyDesignado = g.designadoUid === miUid;
          const eliminado = g.eliminadosRonda.includes(miUid);
          const yaResolvio = g.resueltosRonda.includes(miUid);
          const esMiTurno = !soyDesignado && g.turnoUid === miUid && !eliminado && !yaResolvio && !sala.pendiente && sala.status === 'playing';
          const misCartas = g.manos[miUid] ?? [];
          const misPistas = g.pistas[miUid] ?? [];
          const ultimoLog = g.historial[g.historial.length - 1];

          return (
            <div className="space-y-4">
              {ultimoLog && (
                <div className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
                  <Eye className="h-4 w-4 shrink-0 text-sky-400" />
                  <span><strong>Última jugada en la mesa:</strong> {ultimoLog}</span>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs sm:col-span-2">
                  <div className="mb-2 font-bold text-amber-400">
                    Ronda {g.ronda}/6 · Designado: {sala.jugadores[g.designadoUid]?.nombre}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {g.ordenRotacion.map((id) => (
                      <div key={id} className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1">
                        <span className="font-semibold">{sala.jugadores[id]?.nombre}:</span>{' '}
                        <span className="text-amber-300">{g.scores[id] ?? 0} pts</span>
                        {g.eliminadosRonda.includes(id) && ' ❌'}
                        {g.resueltosRonda.includes(id) && ' ✅'}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs">
                  <div className="font-bold text-slate-300">Turno actual</div>
                  <div className="mt-1 text-base font-bold text-emerald-400">
                    {sala.jugadores[g.turnoUid]?.nombre}
                  </div>
                </div>
              </div>

              {soyDesignado && miCarton && (
                <CalleCasas carton={miCarton} titulo="Eres el Jugador Designado esta ronda (Tu Cartón)" />
              )}

              {!soyDesignado && (
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 lg:col-span-2">
                    {misCartas.length === 0 && g.reservaIds.length === 0 ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-emerald-300">Todas tus preguntas respondidas</h4>
                          {esMiTurno && (
                            <button
                              onClick={() => { setIntentoInicial(null); setModalAbierto(true); }}
                              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                            >
                              Adivinar Gato
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {misPistas.map((p, i) => (
                            <div key={i} className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-100">
                              {resumenVisualPregunta(p.pregunta, p.respuesta)}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold">
                            {eliminado ? 'Eliminado en esta ronda' : yaResolvio ? '¡Ya adivinaste esta ronda!' : esMiTurno ? '🟢 Tu turno' : '⏳ Esperando turno'}
                          </span>
                          {esMiTurno && (
                            <button
                              onClick={() => { setIntentoInicial(null); setModalAbierto(true); }}
                              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                            >
                              Adivinar Gato
                            </button>
                          )}
                        </div>

                        <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                          {misCartas.map((id) => {
                            const q = PREGUNTAS.find((p) => p.id === id)!;
                            return (
                              <button
                                key={id}
                                disabled={!esMiTurno}
                                onClick={() => enviarPreguntaOnline(codigo, 'CHALLENGER', miUid, id)}
                                className="rounded-xl border border-slate-700 bg-slate-950/70 p-2 text-left text-xs hover:border-amber-400 disabled:opacity-40"
                              >
                                <div className="font-bold text-amber-400">{resumenVisualPregunta(q)}</div>
                                #{q.id} {q.texto}
                              </button>
                            );
                          })}
                          {misCartas.length === 0 && g.reservaIds.length > 0 && esMiTurno && (
                            <button
                              onClick={() => tomarReserva1v5(sala, miUid)}
                              className="col-span-full rounded-xl bg-indigo-600 py-2 text-xs font-bold"
                            >
                              Tomar 2 preguntas de la reserva ({g.reservaIds.length} restantes)
                            </button>
                          )}
                        </div>
                      </>
                    )}

                    <div className="max-h-32 space-y-1 overflow-y-auto border-t border-slate-800 pt-2 text-xs">
                      {[...misPistas].reverse().map((p, i) => (
                        <div key={i}>
                          <span className="font-semibold text-amber-300">{resumenVisualPregunta(p.pregunta, p.respuesta)}</span>{' '}
                          <span className="text-slate-500">· #{p.pregunta.id} {p.pregunta.texto}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <ChatPanel
                    codigoSala={codigo}
                    miUid={miUid}
                    miNombre={miNombre}
                    mensajes={mensajes}
                    es2v2={false}
                  />
                </div>
              )}

              {!soyDesignado && (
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
                      <Network className="h-4 w-4" /> Mapa de Nodos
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
              )}

              <ModalAdivinar
                abierto={modalAbierto}
                inicial={intentoInicial}
                onCerrar={() => { setModalAbierto(false); setIntentoInicial(null); }}
                onConfirmar={(intento: IntentoGato) => {
                  setModalAbierto(false);
                  setIntentoInicial(null);
                  enviarAdivinanzaOnline(codigo, 'CHALLENGER', miUid, intento);
                }}
              />
            </div>
          );
        })()
      )}

      <VictoriaOverlay
        visible={mostrarVictoria}
        gane={Boolean(ganePartida)}
        titulo={ganePartida ? '¡Victoria!' : 'Fin de la partida'}
        subtitulo={sala.ganadorTexto ? `Ganador: ${sala.ganadorTexto}` : 'Revisa la tabla final de la sala.'}
        onCerrar={() => setMostrarVictoria(false)}
      />
    </div>
  );
}