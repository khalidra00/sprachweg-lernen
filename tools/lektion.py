#!/usr/bin/env python3
"""Sprachweg Lernen – baut eine Hausaufgabe aus GIFT + lektion.json.

    python3 tools/lektion.py <ordner-der-lektion>

Der Ordner enthält:
  lektion.json   Titel, Teile, Bilder, Audios, Darija-Hilfe (siehe ANLEITUNG.md)
  *.gift         die Fragen (Name in lektion.json → "gift")

Ergebnis im selben Ordner:
  lektion.sql        in Supabase → SQL Editor einfügen und ausführen
  lektion.test.json  nur für die lokale Vorschau

WICHTIG: Lektionsordner (Fragen + Lösungen) gehören NICHT ins Git-Repository.
"""
import json, re, sys, hashlib, os

# ---------------- GIFT ----------------
ESC = {r'\:': '\x01', r'\=': '\x02', r'\~': '\x03', r'\{': '\x04', r'\}': '\x05', r'\#': '\x06'}
UNESC = {'\x01': ':', '\x02': '=', '\x03': '~', '\x04': '{', '\x05': '}', '\x06': '#'}
def esc(s):
    for k, v in ESC.items(): s = s.replace(k, v)
    return s
def unesc(s):
    for k, v in UNESC.items(): s = s.replace(k, v)
    return s
def quotes(s):  # „Text" → „Text“
    return re.sub(r'„([^"“]*)"', r'„\1“', s)
def clean(s): return quotes(unesc(s).strip())

def parse_gift(text):
    lines = [l for l in text.splitlines() if not l.strip().startswith('//') and not l.strip().startswith('$CATEGORY')]
    blocks, cur = [], []
    for l in lines + ['']:
        if l.lstrip().startswith('::') and cur: blocks.append('\n'.join(cur)); cur = []
        if l.strip(): cur.append(l)
        elif cur: blocks.append('\n'.join(cur)); cur = []
    out = []
    for b in blocks:
        b = esc(b)
        m = re.match(r'\s*::(.*?)::(.*)', b, re.S)
        if not m: raise SystemExit('GIFT: Frage ohne ::Name:: → ' + unesc(b)[:60])
        name, rest = m.group(1).strip(), m.group(2)
        i, j = rest.find('{'), rest.rfind('}')
        prompt = (rest[:i].strip() + (' ___ ' + rest[j+1:].strip() if rest[j+1:].strip() else '')).strip()
        body = rest[i+1:j]
        toks = re.findall(r'([=~])([^=~]*)', body)
        toks = [(k, re.split(r'\x06', v)[0].strip()) for k, v in toks]   # Feedback (#) entfernen
        qid = name.split()[0]
        q = {'id': qid, 'name': name, 'prompt': clean(prompt).replace('\n', ' ')}
        if toks and all(k == '=' and '->' in v for k, v in toks):
            q['type'] = 'match'
            q['pairs'] = [[clean(v.split('->', 1)[0]), clean(v.split('->', 1)[1])] for k, v in toks]
        elif toks and all(k == '=' for k, v in toks):
            q['type'] = 'text'
            seen = []
            for k, v in toks:
                if clean(v).lower() not in [s.lower() for s in seen]: seen.append(clean(v))
            q['accept'] = seen
        else:
            q['type'] = 'mc'
            q['correct'] = [clean(v) for k, v in toks if k == '='][0]
            q['options'] = [clean(v) for k, v in toks]
        mt = re.search(r'-T(\d+)-', qid)
        q['teil'] = int(mt.group(1)) if mt else 1
        out.append(q)
    return out

def h(s): return int(hashlib.md5(s.encode()).hexdigest(), 16)
def shuffled(items, seed, avoid=None):
    """deterministisch mischen; nicht in der Reihenfolge 'avoid' (= Lösung)"""
    n = len(items)
    for k in range(n * 3):
        r = sorted(items, key=lambda x: h(f'{seed}|{k}|{x}'))
        if r != (avoid or []): return r
    return items

# ---------------- Bauen ----------------
def build(folder):
    L = json.load(open(os.path.join(folder, 'lektion.json'), encoding='utf-8'))
    qs = parse_gift(open(os.path.join(folder, L['gift']), encoding='utf-8').read()) if L.get('gift') else []
    hw = L['id']
    alt = L.get('alt', {})
    rows, keys, sql = [], {}, []
    def img(f): return {'src': f, 'alt': alt.get(f, '')} if f else None
    # Fragen direkt aus lektion.json ("fragen_liste"), ohne GIFT – für Typen, die GIFT nicht kennt (multi, Flaggen, …)
    for i, f in enumerate(L.get('fragen_liste', [])):
        d = dict(f.get('data', {}))
        if f.get('bild'): d['image'] = img(f['bild'])
        if f.get('audio'): d['audio'] = f['audio']; d.setdefault('icon', 'headphones')
        if L.get('darija', {}).get(f['id']): d['darija'] = L['darija'][f['id']]
        if 'mischen' in f:   # Antwortmöglichkeiten deterministisch mischen
            d[f['mischen']] = shuffled(d[f['mischen']], f['id'], d[f['mischen']] if f['type'] != 'mc' else None)
        rows.append({'id': f['id'], 'homework_id': hw, 'teil': f['teil'], 'sort': i, 'type': f['type'], 'prompt': f['prompt'], 'data': d})
        keys[f['id']] = {'a': f['key'], 'after': f.get('after')}
    for i, q in enumerate(qs, start=len(rows)):
        cfg = L.get('fragen', {}).get(q['id'], {})
        d = {}
        # Audio-Platzhalter [AUDIO n]
        m = re.search(r'\[(AUDIO \d+)\]\s*', q['prompt'])
        if m:
            d['audio'] = L['audio'][m.group(1)]
            q['prompt'] = q['prompt'].replace(m.group(0), '').strip()
            d['icon'] = 'pen' if q['type'] == 'text' else 'headphones'
        if cfg.get('bild'): d['image'] = img(cfg['bild'])
        # optionale Übersetzung der Frage in Darija (nur die Frage, nicht die Antworten)
        if L.get('darija', {}).get(q['id']): d['darija'] = L['darija'][q['id']]
        if q['type'] == 'mc':
            o = q['options']
            d['options'] = sorted(o, key=str.lower) if len(o) <= 2 else shuffled(o, q['id'], o)
            key = q['correct']
        elif q['type'] == 'text':
            key = q['accept']
        else:
            left = [p[0] for p in q['pairs']]; right = [p[1] for p in q['pairs']]
            rb = cfg.get('zeilen_bilder')
            d['rows'] = [({'img': img(rb[k])} if rb else {'text': left[k]}) for k in range(len(left))]
            d['choices'] = shuffled(right, q['id'], right)
            key = right
        after = None
        # Dialog ordnen: Zeilen „A …“ + richtige Reihenfolge → Dialog nach der Antwort
        lines = dict(re.findall(r'(?:^|<br>)\s*([A-H])\s+(„[^“]*“)', q['prompt']))
        if q['type'] == 'mc' and lines and re.fullmatch(r'[A-H](\s*–\s*[A-H])+', key):
            order = re.findall(r'[A-H]', key)
            after = {'dialog': [lines[c].strip('„“') for c in order]}
            if cfg.get('typ') == 'ordnen':
                # Karten in der Reihenfolge A, B, C … (schon gemischt); Ton pro Satz aus "satz_audio" (in Lösungs-Reihenfolge)
                sa = cfg.get('satz_audio', [])
                aud = {c: (sa[i] if i < len(sa) else None) for i, c in enumerate(order)}
                q['type'] = 'order'
                d.pop('options', None)
                d['cards'] = [{'text': lines[c].strip('„“'), **({'audio': aud[c]} if aud[c] else {})} for c in sorted(lines)]
                q['prompt'] = re.split(r'<br>\s*[A-H]\s+„', q['prompt'])[0].strip()
                key = after['dialog']
        if cfg.get('audio_danach'):
            after = after or {}; after['audio'] = cfg['audio_danach']
        rows.append({'id': q['id'], 'homework_id': hw, 'teil': q['teil'], 'sort': i, 'type': q['type'], 'prompt': q['prompt'], 'data': d})
        keys[q['id']] = {'a': key, 'after': after}

    teile = []
    for t in L['teile']:
        t = dict(t)
        if t.get('bild'): t['image'] = img(t.pop('bild'))
        m = t.get('media') or {}
        for w in m.get('words', []):
            if w.get('bild'): w['image'] = img(w.pop('bild'))
        for it in m.get('items', []):
            if it.get('bild'): it['image'] = img(it.pop('bild'))
            for c in it.get('choose', []):
                if c.get('bild'): c['image'] = img(c.pop('bild'))
        teile.append(t)

    J = lambda x: "'" + json.dumps(x, ensure_ascii=False).replace("'", "''") + "'::jsonb"
    T = lambda x: "'" + str(x).replace("'", "''") + "'"
    sql += [f"-- Sprachweg Lernen – {L['titel']} · Woche {L['woche']} ({len(rows)} Fragen). Automatisch erzeugt mit tools/lektion.py",
            "-- Supabase → SQL Editor → New query → einfügen → Run. Kann wiederholt werden (aktualisiert die Lektion).",
            "begin;",
            f"insert into public.homeworks (id, week, day, title, subtitle, teile, sort, published) values ({T(hw)}, {L['woche']}, {T(L['tag'])}, {T(L['titel'])}, {T(L.get('untertitel',''))}, {J(teile)}, {L.get('sort',1)}, {str(L.get('veroeffentlicht', True)).lower()})",
            "  on conflict (id) do update set week=excluded.week, day=excluded.day, title=excluded.title, subtitle=excluded.subtitle, teile=excluded.teile, sort=excluded.sort, published=excluded.published;",
            *([f"update public.homeworks set due_at = ({T(L['abgabe'])}::timestamp at time zone 'Africa/Casablanca') where id = {T(hw)};  -- Abgabefrist (Ortszeit Marokko)"] if L.get('abgabe') else []),
            f"delete from public.questions where homework_id = {T(hw)} and id not in ({', '.join(T(r['id']) for r in rows)});"]
    for r in rows:
        k = keys[r['id']]
        sql.append(f"insert into public.questions (id, homework_id, teil, sort, type, prompt, data) values ({T(r['id'])}, {T(hw)}, {r['teil']}, {r['sort']}, {T(r['type'])}, {T(r['prompt'])}, {J(r['data'])}) on conflict (id) do update set homework_id=excluded.homework_id, teil=excluded.teil, sort=excluded.sort, type=excluded.type, prompt=excluded.prompt, data=excluded.data;")
        sql.append(f"insert into public.question_keys (question_id, answer, after) values ({T(r['id'])}, {J(k['a'])}, {J(k['after']) if k['after'] else 'null'}) on conflict (question_id) do update set answer=excluded.answer, after=excluded.after;")
    sql.append("commit;")
    open(os.path.join(folder, 'lektion.sql'), 'w', encoding='utf-8').write('\n'.join(sql) + '\n')
    hwrow = {'id': hw, 'week': L['woche'], 'day': L['tag'], 'title': L['titel'], 'subtitle': L.get('untertitel', ''), 'teile': teile, 'sort': L.get('sort', 1), 'published': True}
    open(os.path.join(folder, 'lektion.test.json'), 'w', encoding='utf-8').write(json.dumps({'hw': hwrow, 'qs': rows, 'keys': keys}, ensure_ascii=False))

    # Prüfungen
    files, ohne_ton = set(), []
    for r in rows:
        d = r['data']
        if d.get('image'): files.add(('bilder', d['image']['src']))
        for row in d.get('rows', []):
            if row.get('img'): files.add(('bilder', row['img']['src']))
        if d.get('audio'): files.add(('audio', d['audio'] + '.mp3'))
        for c in d.get('cards', []):
            if c.get('audio'): files.add(('audio', c['audio'] + '.mp3'))
            elif 'uebung' not in d: ohne_ton.append(f"{r['id']}: Satz „{c['text']}“")   # Video-Übungen: Sätze bewusst ohne Ton
        a = keys[r['id']]['after']
        if a and a.get('audio'): files.add(('audio', a['audio'] + '.mp3'))
    for t in teile:
        if t.get('image'): files.add(('bilder', t['image']['src']))
        m = t.get('media') or {}
        if m.get('audio'): files.add(('audio', m['audio'] + '.mp3'))
        for w in m.get('words', []):
            if w.get('image'): files.add(('bilder', w['image']['src']))
            if w.get('audio'): files.add(('audio', w['audio'] + '.mp3'))
            else: ohne_ton.append(f"Teil {t['n']} Wortkarte: {w['de']}")
        for c, k in (m.get('letters') or {}).items(): files.add(('audio', k + '.mp3'))
        for it in m.get('items', []):
            if it.get('image'): files.add(('bilder', it['image']['src']))
            for c in it.get('choose', []):
                if c.get('image'): files.add(('bilder', c['image']['src']))
    missing = [f'{a}/{f}' for a, f in sorted(files) if not os.path.exists(os.path.join(folder, a, f))]
    noalt = sorted({f for a, f in files if a == 'bilder' and not alt.get(f)})
    print(f"OK: {len(rows)} Fragen, {len(teile)} Teile, {len(files)} Dateien verwendet → lektion.sql")
    for t in sorted({r['type'] for r in rows}): print(f"   {t}: {sum(r['type']==t for r in rows)}")
    if missing: print("FEHLT:", *missing, sep='\n   ')
    ohne_dj = [r['id'] for r in rows if not r['data'].get('darija')]
    if ohne_dj: print("OHNE Darija-Übersetzung:", *ohne_dj, sep='\n   ')
    # Liste „fehlende Audios“: Stellen ohne eigenen Clip (dort wird kein Abspiel-Knopf gezeigt)
    fa = ohne_ton + [f'Datei fehlt: {m}' for m in missing if m.startswith('audio/')]
    open(os.path.join(folder, 'fehlende_audios.txt'), 'w', encoding='utf-8').write('\n'.join(fa) + '\n' if fa else 'keine\n')
    if fa: print("FEHLENDE AUDIOS (kein Knopf):", *fa, sep='\n   ')
    if noalt: print("OHNE alt-Text:", *noalt, sep='\n   ')
    return 1 if missing else 0

if __name__ == '__main__':
    sys.exit(build(sys.argv[1] if len(sys.argv) > 1 else '.'))
