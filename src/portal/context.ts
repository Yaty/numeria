/**
 * Contexte de jeu branché sur Rails : état et essais envoyés en JSON.
 * Les essais partent par lots ; l'état est sauvegardé avec un léger délai.
 */
import { speak } from '../ui/speech';
import type { AttemptRecord, GameContext, PlayerProfile } from './types';

export interface PortalConfig {
  slug: string;
  profile: PlayerProfile;
  mode: 'seance' | 'maison';
  adult: boolean;
  state: unknown;
  settings: Record<string, unknown>;
  /** URL de base : POST {base}/state, {base}/settings, {base}/attempts.
   *  null : essai sans compte, état et réglages dans le navigateur (storageKey). */
  apiBase: string | null;
  storageKey?: string;
  exitUrl: string;
  /** Voix neuronale choisie par le compte (null : voix par défaut de l'appareil). */
  voice?: string | null;
}

function csrf(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

async function post(url: string, body: unknown, keepalive = false): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf(), Accept: 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
    keepalive,
  });
  if (res.status === 401) window.location.href = '/session/new';
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

function readLocal(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage plein ou interdit : l'essai continue sans sauvegarde */
  }
}

/** Essai sans compte : rien ne part au serveur, les essais ne sont pas gardés. */
function localContext(cfg: PortalConfig): GameContext & { flush(): void } {
  const key = cfg.storageKey ?? `essai-${cfg.slug}`;
  return {
    slug: cfg.slug,
    profile: cfg.profile,
    mode: cfg.mode,
    adult: cfg.adult,
    state: readLocal(key),
    settings: (readLocal(`${key}-reglages`) as Record<string, unknown> | null) ?? {},
    saveState: (state) => writeLocal(key, state),
    saveSettings(settings) {
      this.settings = settings;
      writeLocal(`${key}-reglages`, settings);
    },
    record: () => {},
    speak: (t) => speak(t),
    exit: () => {
      window.location.href = cfg.exitUrl;
    },
    flush: () => {},
  };
}

export function portalContext(cfg: PortalConfig): GameContext & { flush(): void } {
  if (cfg.apiBase === null) return localContext(cfg);
  let pending: AttemptRecord[] = [];
  let stateToSave: unknown = undefined;
  let stateTimer = 0;
  let attemptTimer = 0;

  const flushAttempts = (keepalive = false) => {
    window.clearTimeout(attemptTimer);
    if (pending.length === 0) return;
    const batch = pending;
    pending = [];
    post(`${cfg.apiBase}/attempts`, { mode: cfg.mode, attempts: batch }, keepalive).catch(() => {
      pending = [...batch, ...pending];
    });
  };
  const flushState = (keepalive = false) => {
    window.clearTimeout(stateTimer);
    if (stateToSave === undefined) return;
    const s = stateToSave;
    stateToSave = undefined;
    post(`${cfg.apiBase}/state`, { state: s }, keepalive).catch(() => {
      stateToSave ??= s;
    });
  };

  return {
    slug: cfg.slug,
    profile: cfg.profile,
    mode: cfg.mode,
    adult: cfg.adult,
    state: cfg.state,
    settings: cfg.settings,
    saveState(state) {
      stateToSave = structuredClone(state);
      window.clearTimeout(stateTimer);
      stateTimer = window.setTimeout(() => flushState(), 1500);
    },
    saveSettings(settings) {
      this.settings = settings;
      post(`${cfg.apiBase}/settings`, { settings }).catch((e) => console.error(e));
    },
    record(a) {
      pending.push(a);
      window.clearTimeout(attemptTimer);
      attemptTimer = window.setTimeout(() => flushAttempts(), pending.length >= 5 ? 0 : 3000);
    },
    speak: (t) => speak(t),
    exit() {
      flushAttempts(true);
      flushState(true);
      window.location.href = cfg.exitUrl;
    },
    flush() {
      flushAttempts(true);
      flushState(true);
    },
  };
}
