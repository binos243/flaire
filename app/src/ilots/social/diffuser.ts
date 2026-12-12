// Partage d'un texte : feuille système si elle existe, sinon copie.
import { afficherToast } from '../pourtoi/toast';

export const copier = async (texte: string, toast = 'Message copié.'): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(texte);
    afficherToast(toast);
    return true;
  } catch {
    return false;
  }
};

export async function partagerTexte(
  texte: string,
  copie = 'Message copié.',
): Promise<'partage' | 'copie' | 'rien'> {
  const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ text: texte });
      return 'partage';
    } catch {
      return 'rien';
    }
  }
  return (await copier(texte, copie)) ? 'copie' : 'rien';
}
