import type { Metadata } from "next";
import { Library } from "@/components/library";
import { getGames } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Biblioteca",
};

export default async function LibraryPage() {
  const games = await getGames();
  return <Library games={games} />;
}
