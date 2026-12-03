"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDate, type Game, type ScoreRow } from "@/lib/games";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";

const TOP_CLASS = [" top1", " top2", " top3"];
const fmt = (n: number) => n.toLocaleString("es-ES");
const pad2 = (n: number) => String(n).padStart(2, "0");

function PodiumSlot({ row, place }: { row: ScoreRow | undefined; place: "gold" | "silver" | "bronze" }) {
  const gold = place === "gold";
  // Hueco vacío cuando el juego tiene menos de 3 jugadores en el ranking.
  if (!row) {
    return (
      <div className={"podium-slot " + place}>
        <div className="rank-num" style={gold ? { fontSize: 36, marginTop: 4 } : undefined}>
          —
        </div>
      </div>
    );
  }
  return (
    <div className={"podium-slot " + place}>
      {gold && (
        <div className="pixel" style={{ fontSize: 9, color: "var(--gold)", letterSpacing: "0.18em" }}>
          CAMPEÓN
        </div>
      )}
      <div className="rank-num" style={gold ? { fontSize: 36, marginTop: 4 } : undefined}>
        {pad2(row.rank)}
      </div>
      <div className="name">{row.name}</div>
      <div className="score" style={gold ? { fontSize: 20 } : undefined}>
        {fmt(row.score)}
      </div>
      <div className="date">{row.date}</div>
    </div>
  );
}

/** Mejor marca del jugador de la sesión en un juego, leída desde el navegador. */
function usePlayerBest(gameId: string, player: string | undefined): ScoreRow | null {
  // El resultado se guarda con la clave de la consulta: si cambia la pestaña o el
  // usuario, no se muestra una marca de otra consulta mientras llega la nueva.
  const [result, setResult] = useState<{ key: string; row: ScoreRow | null } | null>(null);
  const key = player ? `${gameId}|${player}` : null;

  useEffect(() => {
    if (!key || !player) return;
    let cancelled = false;
    createClient()
      .from("leaderboard")
      .select("player, score, created_at, rank")
      .eq("game_id", gameId)
      .eq("player", player)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.error("TU MEJOR MARCA:", error.message);
        setResult({
          key,
          row: data
            ? { rank: data.rank ?? 0, name: data.player, score: data.score, date: formatDate(data.created_at) }
            : null,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, gameId, player]);

  return result && result.key === key ? result.row : null;
}

export function HallOfFame({ games, boards }: { games: Game[]; boards: Record<string, ScoreRow[]> }) {
  const { user } = useSession();
  const [tab, setTab] = useState(games[0]?.id ?? "");
  const game = games.find((g) => g.id === tab) ?? games[0];
  const rows = boards[tab] ?? [];
  const best = usePlayerBest(tab, user?.name);

  if (!game) return null;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"chip" + (tab === g.id ? " active" : "")}
            aria-pressed={tab === g.id}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot row={rows[1]} place="silver" />
        <PodiumSlot row={rows[0]} place="gold" />
        <PodiumSlot row={rows[2]} place="bronze" />
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.map((r, i) => (
          <div
            key={tab + r.name}
            className={"tr" + (TOP_CLASS[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{pad2(r.rank)}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{fmt(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && best && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div className="tr you" style={{ animationDelay: `${rows.length * 50 + 50}ms` }}>
              <div className="rk" style={{ color: "var(--yellow)" }}>
                #{pad2(best.rank)}
              </div>
              <div className="pl" style={{ color: "var(--yellow)" }}>
                {user.name}
              </div>
              <div className="sc" style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}>
                {fmt(best.score)}
              </div>
              <div className="dt">{best.date}</div>
            </div>
          </>
        )}
      </div>

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/juegos" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
