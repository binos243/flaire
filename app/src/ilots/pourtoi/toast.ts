// Messages brefs de Pour toi : même conteneur et mêmes classes que ceux de l'ancien code (#toasts, .toast-act).
export interface BoutonToast {
  texte: string;
  /** Appelé au toucher ; le message est déjà fermé. */
  faire: () => void;
}

export function afficherToast(message: string, boutons: BoutonToast[] = [], ms = 5000): () => void {
  const conteneur = document.getElementById('toasts');
  if (!conteneur) return () => undefined;
  const d = document.createElement('div');
  d.className = boutons.length ? 'toast toast-act' : 'toast';
  const sp = document.createElement('span');
  sp.textContent = message;
  d.appendChild(sp);
  const fermer = () => {
    clearTimeout(minuteur);
    d.parentNode?.removeChild(d);
  };
  for (const b of boutons) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = b.texte;
    el.addEventListener('click', () => {
      fermer();
      b.faire();
    });
    d.appendChild(el);
  }
  conteneur.appendChild(d);
  const minuteur = setTimeout(fermer, boutons.length ? ms : Math.min(ms, 4000));
  return fermer;
}
