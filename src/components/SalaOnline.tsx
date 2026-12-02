import { ReactNode, useEffect, useState } from 'react';
import { Eye, Network, Play, Table2, Users } from 'lucide-react';
import { Carton } from '../data/catalog';
import { PREGUNTAS } from '../data/questions';
import { NotasTablero, crearNotasIniciales } from '../engine/deduction';
import { IntentoGato } from '../engine/evaluator';
import { Lado, puedeAdivinarAhora } from '../engine/gameLoop';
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
import { BotonAdivinar, CarruselPreguntas } from './CarruselPreguntas';
import { ChatFlotante } from './ChatFlotante';
import { HojaNotas } from './HojaNotas';
import { ModalAdivinar } from './ModalAdivinar';
import { EnlaceMapa, NodoMapa, TableroNodos } from './TableroNodos';
import { VictoriaOverlay } from './VictoriaOverlay';
import { resumenVisualPregunta } from './visualCatalog';

interface Props {
  codigo: string;
  miUid: string;
  miNombre: string;
  onSalir: () => void; // ya no se usa aquí (la barra superior vuelve al lobby), se mantiene por compatibilidad con App
}

/** Selector Hoja de Deducción / Mapa de Nodos (se reutiliza en 2 lados y en 1v5) */
function SelectorHerramienta({
  valor,
  onCambiar,
}: {
  valor: 'tabla' | 'nodos';
  onCambiar: (v: 'tabla' | 'nodos') => void;
}): ReactNode {
  const base = 'flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold';
  const on = 'bg-indigo-600 text-white';
  const off = 'border border-slate-800 bg-slate-900 text-slate-400';
  return (
    <div className="flex gap-2">
      <button onClick={() => onCambiar('tabla')} className={`${base} ${valor === 'tabla' ? on : off}`}>
        <Table2 className="h-4 w-4" /> Hoja de Deducción
      </button>
      <button onClick={() => onCambiar('nodos')} className={`${base} ${valor === 'nodos' ? on : off}`}>
        <Network className="h-4 w-4" /> Mapa de Nodos
      </button>
    </div>
  );
}

export function SalaOnline({ codigo, miUid, miNombre }: Props) {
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

  function abrirAdivinar() {
    setIntentoInicial(null);
    setModalAbierto(true);
  }

  const ganePartida =
    sala.modo === '1v5' && sala.game1v5
      ? Object.entries(sala.game1v5.scores).sort((a, b) => b[1] - a[1])[0]?.[0] === miUid
      : sala.game2Lados?.ganador === miEquipo;

  return (
    <div className="space-y-4">
      {/* ===== SALA DE ESPERA ===== */}
      {sala.status === 'waiting' && (
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
            <Users className="h-5 w-5 text-indigo-400" />
            Jugadores conectados ({listaJugadores.length}/{sala.capacidad}) · {sala.modo.toUpperCase()}
          </h3>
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
          <p className="mt-3 text-center text-[11px] text-slate-500">
            Comparte el código de sala (arriba, en la barra) para que se unan. El chat está en el botón de abajo a la derecha.
          </p>
        </div>
      )}

      {/* ===== 1v1 y 2v2 ===== */}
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

          // No se puede adivinar durante los turnos de la Fase 1
          const puedeAdivinar = puedeAdivinarAhora(g) && (esMiTurno || enDeduccion);
          const disponiblesFase3 = g[rival].usadasIds.filter(
            (id) => !g[lado].usadasIds.includes(id) && !g[lado].manoIds.includes(id)
          );
          const ultimaPistaRival = g[rival].pistas[g[rival].pistas.length - 1];
          const sinCartas = g[lado].manoIds.length === 0 && !(g.fase === 3 && disponiblesFase3.length > 0);

          // Carrusel: tu mano; si está vacía en Fase 3, las preguntas que puedes pedir al rival
          const idsCarrusel = g[lado].manoIds.length > 0 ? g[lado].manoIds : g.fase === 3 ? disponiblesFase3 : [];
          const preguntasCarrusel = idsCarrusel.map((id) => PREGUNTAS.find((p) => p.id === id)!);
          const pidiendoFase3 = g[lado].manoIds.length === 0 && g.fase === 3;

          const pistasMostradas = tabPistas === 'mias' ? g[lado].pistas : g[rival].pistas;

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

              {/* Cartón compacto */}
              {miCarton && <CalleCasas carton={miCarton} titulo={`Cartón secreto de tu equipo (${lado})`} />}

              {/* Aviso de deducción: solo "seguir"; adivinar está en el CTA */}
              {enDeduccion && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/50 bg-indigo-500/10 p-4">
                  <div className="text-sm font-semibold text-indigo-200">
                    Momento de Deducción (Fin de Fase {g.fase})
                  </div>
                  <button
                    onClick={() => pasarDeduccionOnline(sala, lado)}
                    className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold hover:bg-slate-700"
                  >
                    Seguir a Fase {g.fase + 1}
                  </button>
                </div>
              )}

              {/* Zona central: turno + carrusel + CTA */}
              <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {sala.status === 'finished'
                        ? 'Partida finalizada'
                        : esMiTurno
                          ? '🟢 Turno de tu equipo'
                          : enDeduccion
                            ? 'Momento de deducción'
                            : `⏳ Turno de Equipo ${g.turno}`}
                    </div>
                    <p className="text-xs text-slate-400">
                      Fase {g.fase} · {g[lado].manoIds.length} preguntas en mano
                    </p>
                    {g.fase === 1 && g.subEstado === 'TURNOS' && (
                      <p className="text-[11px] text-amber-300/80">Podrán adivinar al terminar la Fase 1.</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {esMiTurno && sinCartas && (
                      <button
                        onClick={() => pasarDeduccionOnline(sala, lado)}
                        className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold hover:bg-slate-700"
                      >
                        Pasar turno
                      </button>
                    )}
                    <BotonAdivinar disabled={!puedeAdivinar} onClick={abrirAdivinar} />
                  </div>
                </div>

                {pidiendoFase3 && esMiTurno && (
                  <p className="text-xs text-amber-300">
                    Fase 3: elige una pregunta que ya hizo el rival para pedirla en este turno.
                  </p>
                )}

                <CarruselPreguntas
                  preguntas={preguntasCarrusel}
                  habilitado={esMiTurno}
                  onElegir={(id) =>
                    pidiendoFase3
                      ? intercambiarPreguntaOnline(sala, lado, -1, id)
                      : enviarPreguntaOnline(codigo, lado, miUid, id)
                  }
                  vacio="Sin preguntas disponibles en esta fase: pasa turno o intenta adivinar."
                />

                {/* Pistas */}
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
                    {[...pistasMostradas].reverse().map((p, i) => (
                      <div key={i} className="text-slate-300">
                        <span className="font-semibold text-amber-300">
                          {resumenVisualPregunta(p.pregunta, p.respuesta)}
                        </span>{' '}
                        <span className="text-slate-500">
                          · #{p.pregunta.id} {p.pregunta.texto}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Herramientas de deducción */}
              <div className="space-y-3">
                <SelectorHerramienta valor={herramienta} onCambiar={setHerramienta} />

                {herramienta === 'tabla' ? (
                  <HojaNotas
                    notas={notas}
                    onChange={actualizarNotas}
                    onProponerCasa={
                      puedeAdivinar
                        ? (casa) => {
                            setIntentoInicial(casa);
                            setModalAbierto(true);
                          }
                        : undefined
                    }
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
                onCerrar={() => {
                  setModalAbierto(false);
                  setIntentoInicial(null);
                }}
                onConfirmar={(intento: IntentoGato) => {
                  setModalAbierto(false);
                  setIntentoInicial(null);
                  enviarAdivinanzaOnline(codigo, lado, miUid, intento);
                }}
              />
            </div>
          );
        })()}

      {/* ===== 1v5 ===== */}
      {(sala.status === 'playing' || sala.status === 'finished') &&
        sala.modo === '1v5' &&
        sala.game1v5 &&
        (() => {
          const g = sala.game1v5;
          const soyDesignado = g.designadoUid === miUid;
          const eliminado = g.eliminadosRonda.includes(miUid);
          const yaResolvio = g.resueltosRonda.includes(miUid);
          const esMiTurno =
            !soyDesignado && g.turnoUid === miUid && !eliminado && !yaResolvio && !sala.pendiente && sala.status === 'playing';
          const misCartas = g.manos[miUid] ?? [];
          const misPistas = g.pistas[miUid] ?? [];
          const ultimoLog = g.historial[g.historial.length - 1];
          const puedoTomarReserva = misCartas.length === 0 && g.reservaIds.length > 0 && esMiTurno;

          const estado = eliminado
            ? 'Eliminado en esta ronda'
            : yaResolvio
              ? '¡Ya adivinaste esta ronda!'
              : esMiTurno
                ? '🟢 Tu turno'
                : '⏳ Esperando turno';

          return (
            <div className="space-y-4">
              {ultimoLog && (
                <div className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
                  <Eye className="h-4 w-4 shrink-0 text-sky-400" />
                  <span>
                    <strong>Última jugada en la mesa:</strong> {ultimoLog}
                  </span>
                </div>
              )}

              {/* Marcador + turno actual */}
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

              {/* Designado: solo ve su cartón compacto */}
              {soyDesignado && miCarton && (
                <CalleCasas carton={miCarton} titulo="Eres el jugador designado esta ronda (tu cartón)" />
              )}

              {/* Retadores: zona central + herramientas */}
              {!soyDesignado && (
                <>
                  <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-white">{estado}</div>
                        <p className="text-xs text-slate-400">
                          {misCartas.length} preguntas en mano · Reserva {g.reservaIds.length}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {puedoTomarReserva && (
                          <button
                            onClick={() => tomarReserva1v5(sala, miUid)}
                            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold hover:bg-indigo-500"
                          >
                            Tomar 2 de la reserva ({g.reservaIds.length})
                          </button>
                        )}
                        <BotonAdivinar disabled={!esMiTurno} onClick={abrirAdivinar} />
                      </div>
                    </div>

                    <CarruselPreguntas
                      preguntas={misCartas.map((id) => PREGUNTAS.find((p) => p.id === id)!)}
                      habilitado={esMiTurno}
                      onElegir={(id) => enviarPreguntaOnline(codigo, 'CHALLENGER', miUid, id)}
                      vacio={
                        g.reservaIds.length > 0
                          ? 'Te quedaste sin preguntas: toma 2 de la reserva en tu turno.'
                          : 'Todas tus preguntas fueron respondidas: intenta adivinar.'
                      }
                    />

                    <div className="max-h-32 space-y-1 overflow-y-auto border-t border-slate-800 pt-2 text-xs">
                      {misPistas.length === 0 && <p className="text-slate-500">Sin pistas aún.</p>}
                      {[...misPistas].reverse().map((p, i) => (
                        <div key={i}>
                          <span className="font-semibold text-amber-300">
                            {resumenVisualPregunta(p.pregunta, p.respuesta)}
                          </span>{' '}
                          <span className="text-slate-500">
                            · #{p.pregunta.id} {p.pregunta.texto}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <SelectorHerramienta valor={herramienta} onCambiar={setHerramienta} />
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
                </>
              )}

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
                  enviarAdivinanzaOnline(codigo, 'CHALLENGER', miUid, intento);
                }}
              />
            </div>
          );
        })()}

      {/* Chat flotante disponible en todas las fases */}
      <ChatFlotante
        codigoSala={codigo}
        miUid={miUid}
        miNombre={miNombre}
        miEquipo={miEquipo}
        mensajes={mensajes}
        es2v2={sala.modo === '2v2'}
      />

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
