import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames, getLeaderboards } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Salón de la Fama",
};

export default async function SalonPage() {
  const [games, boards] = await Promise.all([getGames(), getLeaderboards(12)]);
  return <HallOfFame games={games} boards={boards} />;
}
