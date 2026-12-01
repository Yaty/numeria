"""Génère src/data/familles-formes.ts : les formes fléchies (conjugaisons, pluriels,
féminins) de chaque mot de src/data/familles.ts, d'après Lexique 3.83.

    curl -O http://www.lexique.org/databases/Lexique383/Lexique383.tsv
    python3 scripts/familles-formes.py Lexique383.tsv
"""
import csv, json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src = (root / 'src/data/familles.ts').read_text(encoding='utf-8')
words = set()
for w, members in re.findall(r"f\('([^']+)', '([^']+)'\)", src):
    words.add(w)
    words.update(members.split(', '))
words = {w.replace('’', "'") for w in words}

forms, verbs = {}, {}
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8'), delimiter='\t'):
    lem, ortho = r['lemme'], r['ortho']
    if ' ' in ortho:
        continue
    if r['cgram'] == 'VER':
        verbs.setdefault(lem, set()).add(ortho)
    if lem in words and ortho != lem:
        forms.setdefault(lem, set()).add(ortho)

# Verbe à préfixe (repeindre, endormir, survivre…) : on reprend aussi toutes les
# formes du verbe de base, plus complètes dans Lexique.
for w in words:
    if not re.search(r'(er|ir|re|oir)$', w):
        continue
    for i in range(1, len(w) - 3):
        base = w[i:]
        if base in verbs and len(verbs[base]) > 10:
            forms.setdefault(w, set()).update(w[:i] + x for x in verbs[base] if w[:i] + x != w)
            break

# Lexique ne donne que les formes attestées : on complète par la conjugaison
# régulière des verbes en -er (1er groupe) et en -ir qui font -issons (2e groupe).
PRESENT_ER = 'e es e ons ez ent'
TEMPS_ER = ['ais ais ait ions iez aient', 'ai as a âmes âtes èrent', 'erai eras era erons erez eront',
            'erais erais erait erions eriez eraient', 'e es e ions iez ent', 'asse asses ât assions assiez assent',
            'ant é ée és ées']
TEMPS_IR = ['is is it issons issez issent', 'issais issais issait issions issiez issaient',
            'is is it îmes îtes irent', 'irai iras ira irons irez iront', 'irais irais irait irions iriez iraient',
            'isse isses isse issions issiez issent', 'isse isses ît issions issiez issent', 'issant i ie is ies']
def regular(verb, attested):
    out = set()
    if verb.endswith('er') and verb not in ('aller',):
        stem = verb[:-2]
        for t in [PRESENT_ER] + TEMPS_ER:
            for e in t.split():
                st = stem
                if e[0] in 'aâo' and stem.endswith('g'): st = stem + 'e'
                if e[0] in 'aâo' and stem.endswith('c'): st = stem[:-1] + 'ç'
                out.add(st + e)
    elif verb.endswith('ir') and any(a.endswith('issons') or a.endswith('issant') or a.endswith('issait') for a in attested):
        for t in TEMPS_IR:
            out.update(verb[:-2] + e for e in t.split())
    return out
for w in words:
    if r_ := regular(w, forms.get(w, set())):
        forms.setdefault(w, set()).update(r_ - {w})

out = ['// Généré par scripts/familles-formes.py depuis Lexique 3.83 (lexique.org) : ne pas modifier à la main.',
       '/** Formes fléchies de chaque mot des familles : conjugaisons, pluriels, féminins. */',
       'export const FORMES: Record<string, string> = {']
for lem in sorted(forms):
    out.append(f'  {json.dumps(lem, ensure_ascii=False)}: {json.dumps("|".join(sorted(forms[lem])), ensure_ascii=False)},')
out.append('};\n')
(root / 'src/data/familles-formes.ts').write_text('\n'.join(out), encoding='utf-8')
print(len(forms), 'mots,', sum(map(len, forms.values())), 'formes')
