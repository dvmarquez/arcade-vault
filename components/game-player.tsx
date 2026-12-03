"use client";

import Link from "next/link";
import { useEffect, useState, useTransition, type ComponentType, type CSSProperties } from "react";
import { saveScore, type SaveScoreResult } from "@/app/juegos/[id]/jugar/actions";
import { BloqueBusterScreen } from "@/components/bloque-buster-screen";
import { CaidaScreen } from "@/components/caida-screen";
import { RocasScreen } from "@/components/rocas-screen";
import { SerpentinaScreen } from "@/components/serpentina-screen";
import { BLOQUE_BUSTER_CONTROLS } from "@/lib/bloque-buster/constants";
import { CAIDA_CONTROLS } from "@/lib/caida/constants";
import type { GameCallbacks, GameStats } from "@/lib/game-engine";
import type { Game } from "@/lib/games";
import { ROCAS_CONTROLS } from "@/lib/rocas/constants";
import { SERPENTINA_CONTROLS } from "@/lib/serpentina/constants";
import { useSession } from "@/lib/session";

// ---------- Registro de pantallas de juego real ----------
// Los juegos sin entrada aquí siguen con la simulación del template.

export interface GameScreenProps extends GameCallbacks {
  /** true en pausa o con el modal de fin abierto. */
  paused: boolean;
}

interface GameScreenEntry {
  Screen: ComponentType<GameScreenProps>;
  /** Línea de ayuda bajo el CRT. */
  controls: string;
}

const GAME_SCREENS: Partial<Record<string, GameScreenEntry>> = {
  rocas: { Screen: RocasScreen, controls: ROCAS_CONTROLS },
  caida: { Screen: CaidaScreen, controls: CAIDA_CONTROLS },
  "bloque-buster": { Screen: BloqueBusterScreen, controls: BLOQUE_BUSTER_CONTROLS },
  serpentina: { Screen: SerpentinaScreen, controls: SERPENTINA_CONTROLS },
};

// La simulación siempre tiene vidas; un juego real puede no informarlas.
const START: GameStats = { score: 0, level: 1, lives: 3 };

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const entry = GAME_SCREENS[game.id];
  const [stats, setStats] = useState<GameStats>(START);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  // Cambia en cada JUGAR DE NUEVO: remonta la pantalla real con una partida nueva.
  const [runId, setRunId] = useState(0);
  // null = sin editar: el nombre sigue a la sesión (que se carga tras la hidratación).
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const [saveResult, setSaveResult] = useState<SaveScoreResult | null>(null);
  const [saving, startSaving] = useTransition();
  const name = nameEdit ?? user?.name ?? "INVITADO";
  const { score, level, lives } = stats;

  // Simulación del template (solo juegos sin pantalla real):
  // +10..99 puntos cada 220 ms; sube de nivel cada ~2500 puntos.
  useEffect(() => {
    if (entry || over || paused) return;
    const t = setInterval(() => {
      setStats((p) => {
        const next = p.score + Math.floor(10 + Math.random() * 90);
        return { ...p, score: next, level: next % 2500 < 100 ? p.level + 1 : p.level };
      });
    }, 220);
    return () => clearInterval(t);
  }, [entry, over, paused]);

  // Pausa por teclado (P / Escape) y automática al ocultar la pestaña, para todos los juegos.
  // GamePlayer es el único dueño de la pausa; los motores solo reciben `paused`.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (over || e.repeat || (e.code !== "KeyP" && e.code !== "Escape")) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable))
        return;
      e.preventDefault();
      setPaused((p) => !p);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") setPaused(true);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [over]);

  const onGameOver = (finalScore: number) => {
    setStats((s) => ({ ...s, score: finalScore }));
    setOver(true);
  };

  const restart = () => {
    setStats(START);
    setPaused(false);
    setOver(false);
    setSaveResult(null);
    setRunId((r) => r + 1);
  };

  const onSave = () => {
    startSaving(async () => {
      const result = await saveScore({ gameId: game.id, name, score });
      setSaveResult(result);
    });
  };

  const savedMsg =
    saveResult?.status === "saved"
      ? `▸ GUARDADO · TU MEJOR MARCA: PUESTO #${String(saveResult.rank).padStart(2, "0")}`
      : null;

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          {lives !== undefined && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
            </div>
          )}
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button type="button" className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={() => setOver(true)}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {entry ? (
            <entry.Screen key={runId} paused={paused || over} onStats={setStats} onGameOver={onGameOver} />
          ) : (
            <div className="game-arena">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {paused && (
            <div className="crt-content" style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}>
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{ fontSize: 11, color: "var(--ink-dim)", marginTop: 10, letterSpacing: "0.16em" }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {entry && (
        <p
          className="mono"
          style={{ textAlign: "center", fontSize: 11, color: "var(--ink-dim)", marginTop: 16, letterSpacing: "0.16em" }}
        >
          {entry.controls}
        </p>
      )}

      {over && (
        <div className="modal-bd">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!savedMsg ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) => setNameEdit(e.target.value.toUpperCase().slice(0, 10))}
                    placeholder="TUS INICIALES"
                    aria-label="Tus iniciales"
                    disabled={saving}
                  />
                  <button type="button" className="btn yellow" onClick={onSave} disabled={saving}>
                    {saving ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveResult?.status === "error" && !saving && (
                  <p className="contact-error" role="alert">
                    {saveResult.message}
                  </p>
                )}
              </>
            ) : (
              <div
                className="toast-saved"
                role="status"
                style={{ "--toast-ch": `${savedMsg.length}ch` } as CSSProperties}
              >
                {savedMsg}
              </div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/juegos" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
