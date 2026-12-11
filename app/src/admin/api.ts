import { createClient } from '@supabase/supabase-js';
import '../../../js/config.js';

type Config = { supabaseUrl: string; supabaseKey: string };
const cfg = (window as unknown as { Flair: { CONFIG: Config } }).Flair.CONFIG;

// Session admin propre à l'onglet (sessionStorage) : l'origine binos243.github.io est partagée avec d'autres pages,
// une session en double authentification ne doit pas y rester après la fermeture de l'onglet (revue de sécurité du lot 0).
export const supabase = createClient(cfg.supabaseUrl, cfg.supabaseKey, {
  auth: { storage: window.sessionStorage, storageKey: 'flair-admin', persistSession: true },
});

export class ErreurAdmin extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

let surMfaRequise: () => void = () => {};
export function onMfaRequise(f: () => void) {
  surMfaRequise = f;
}

function code(message: string): string {
  if (message.includes('mfa_requise')) return 'mfa_requise';
  if (message.includes('admin_requis')) return 'admin_requis';
  return 'erreur';
}

export async function rpc<T>(nom: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(nom, args);
  if (error) {
    const c = code(error.message ?? '');
    if (c === 'mfa_requise') surMfaRequise();
    throw new ErreurAdmin(c);
  }
  return data as T;
}

export async function action(
  nom: 'reinitialiser' | 'supprimer_utilisateur',
  userId: string,
): Promise<{ mot_de_passe?: string }> {
  const { data, error } = await supabase.functions.invoke('compte', {
    body: { action: nom, user_id: userId },
  });
  if (error) {
    let texte = '';
    try {
      texte = (await (error as { context?: Response }).context?.clone().text()) ?? '';
    } catch {
      texte = '';
    }
    if (code(texte) === 'mfa_requise') surMfaRequise();
    throw new ErreurAdmin(code(texte));
  }
  return (data ?? {}) as { mot_de_passe?: string };
}
