import { describe, expect, it } from 'vitest';
import { seeded } from '../../src/core/random';
import { distractors, fmt, fmtFraction, game, landmark, makeLine, pickTarget, snap, spoken, spokenFraction, type Level } from '../../src/games/ligne-numerique';

const LEVELS: Level[] = [1, 2, 3, 4, 5, 6];

describe('ligne numérique : lignes', () => {
  it('chaque niveau respecte ses bornes', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const rng = seeded(seed);
      const l1 = makeLine(1, rng);
      expect(l1.start).toBe(0);
      expect(l1.end).toBeGreaterThanOrEqual(100);
      expect(l1.end).toBeLessThanOrEqual(1000);
      const l2 = makeLine(2, rng);
      expect(l2.start).toBeGreaterThan(0);
      expect(l2.end).toBeLessThanOrEqual(1000);
      expect(l2.end - l2.start).toBeGreaterThanOrEqual(40);
      const l3 = makeLine(3, rng);
      expect(l3.start).toBeGreaterThanOrEqual(-10000);
      expect(l3.end).toBeLessThanOrEqual(10000000);
      expect(l3.end - l3.start).toBeGreaterThanOrEqual(1000);
      expect(l3.end - l3.start).toBeLessThanOrEqual(10000);
      const l4 = makeLine(4, rng);
      if (l4.end > 1000) expect(l4.start).toBeGreaterThanOrEqual(0);
      else {
        expect(l4.start).toBeLessThan(0);
        expect(l4.end).toBeGreaterThan(0);
        expect(l4.start).toBeGreaterThanOrEqual(-1000);
      }
    }
  });

  it('niveau 3 : la fenêtre se déplace, souvent sous 0, parfois très haut', () => {
    const starts = Array.from({ length: 400 }, (_, i) => makeLine(3, seeded(i + 1)).start);
    expect(starts.filter((x) => x < 0).length).toBeGreaterThan(100);
    expect(starts.some((x) => x >= 1000000)).toBe(true);
  });

  it('niveau 4 : les millions ; niveau 5 : seulement des virgules', () => {
    const ends4 = new Set<number>();
    const steps5 = new Set<number>();
    for (let seed = 1; seed <= 400; seed++) {
      ends4.add(makeLine(4, seeded(seed)).end);
      const l = makeLine(5, seeded(seed));
      steps5.add(l.step);
      expect(l.end).toBeLessThanOrEqual(10);
    }
    expect([...ends4].some((e) => e >= 1000000)).toBe(true);
    expect([...steps5].some((s) => s <= 0.0001)).toBe(true);
    expect([...steps5].every((s) => s < 1)).toBe(true);
  });

  it('niveau 6 : des fractions, écrites et dites', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const l = makeLine(6, seeded(seed));
      expect(l.den).toBeGreaterThanOrEqual(2);
      expect(l.step).toBeCloseTo(1 / l.den!);
    }
    expect(fmtFraction(0.75, 4)).toBe('3/4');
    expect(fmtFraction(0.5, 4)).toBe('1/2');
    expect(fmtFraction(2, 4)).toBe('2');
    expect(fmtFraction(1.5, 2)).toBe('3/2');
    expect(spokenFraction(0.75, 4)).toBe('trois quarts');
    expect(spokenFraction(0.5, 2)).toBe('un demi');
    expect(spokenFraction(2 / 3, 3)).toBe('deux tiers');
    expect(spokenFraction(3 / 8, 8)).toBe('trois huitièmes');
    expect(spokenFraction(0.2, 5)).toBe('un cinquième');
    expect(spokenFraction(0.7, 10)).toBe('sept dixièmes');
  });

  it('les nombres demandés tombent sur le pas, entre 5 % et 95 % de la ligne', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 300; seed++) {
        const rng = seeded(seed);
        const line = makeLine(level, rng);
        const t = pickTarget(line, rng);
        const f = (t - line.start) / (line.end - line.start);
        expect(f).toBeGreaterThanOrEqual(0.04);
        expect(f).toBeLessThanOrEqual(0.96);
        expect(snap(t, line)).toBe(t);
        if (!line.den) expect(String(t)).not.toMatch(/\d{6,}\.|\.\d{5,}/); // pas de 0,30000000000000004
      }
    }
  });
});

describe('ligne numérique : écriture et repères', () => {
  it('écriture française', () => {
    expect(fmt(1000)).toBe('1 000');
    expect(fmt(-250)).toBe('−250');
    expect(fmt(0.045)).toBe('0,045');
    expect(fmt(1000000)).toBe('1 000 000');
    expect(spoken(-380)).toBe('moins trois-cent-quatre-vingts');
    expect(spoken(2.5)).toBe('deux virgule cinq');
  });

  it('repères', () => {
    expect(landmark(0.5)).toBe('au milieu');
    expect(landmark(0.26)).toBe('au quart');
    expect(landmark(0.45)).toBe('un peu avant le milieu');
    expect(landmark(0.8)).toBe('un peu après les trois quarts');
    expect(landmark(0.06)).toBe('un peu après le début');
    expect(landmark(0.95)).toBe('un peu avant la fin');
  });

  it('distracteurs distincts, sur la ligne, loin de la bonne réponse', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 200; seed++) {
        const rng = seeded(seed);
        const line = makeLine(level, rng);
        const t = pickTarget(line, rng);
        const d = distractors(t, line, rng);
        // fractions sur une ligne courte (0 → 1 en demis) : moins de 3, l'item « lire » est alors évité
        if (!line.den) expect(d.length).toBe(3);
        expect(new Set([t, ...d]).size).toBe(d.length + 1);
        for (const x of d) {
          expect(x).toBeGreaterThanOrEqual(line.start);
          expect(x).toBeLessThanOrEqual(line.end);
          expect(Math.abs(x - t)).toBeGreaterThanOrEqual((line.end - line.start) * 0.1 - 1e-9);
        }
      }
    }
  });
});

describe('ligne numérique : items', () => {
  it('six niveaux, items valides, pas d’émoji ni de chiffre dans la voix', () => {
    expect(game.levels).toHaveLength(6);
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 100; seed++) {
        const item = game.makeItem(level, seeded(seed), []);
        expect(item.key).toMatch(/^nl:/);
        expect(item.custom).toBeTypeOf('function');
        expect(item.say).not.toMatch(/\d/);
        expect(item.explain).toBeTruthy();
      }
    }
  });
});

describe('ligne numérique : déroulé d’une partie', () => {
  it('première moitié : choisir la bonne proposition ; seconde moitié : placer', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 20; seed++) {
        const rng = seeded(seed);
        const kinds = Array.from({ length: 10 }, (_, index) =>
          game.makeItem(level, rng, [], { index, total: 10 }).key.endsWith(':lire') ? 'lire' : 'placer',
        );
        expect(kinds, `niveau ${level}`).toEqual([...Array(5).fill('lire'), ...Array(5).fill('placer')]);
      }
    }
  });
});
