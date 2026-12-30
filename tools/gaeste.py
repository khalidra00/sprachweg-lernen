#!/usr/bin/env python3
"""Gastkonten für Probestunden (probe01 … probe20@sprachweg.ma).

  python3 tools/gaeste.py reset   → legt fehlende Konten an, löscht alle Antworten/Aufnahmen/Abgaben
                                     der Gäste, setzt neue Codes und „Gast NN“ als Namen.
                                     Schreibt die Liste nach  ../lernen-content/gaeste/gaeste_<datum>.csv

Läuft nur in der Claude-Umgebung: der Supabase-Zugang (api.supabase.com) wird vom Proxy eingesetzt,
der geheime Projektschlüssel wird zur Laufzeit geholt und nirgends gespeichert.
"""
import csv, datetime, json, os, secrets, sys, urllib.request

REF = 'mrinjrzonihqmyrakexb'
N = 20
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'lernen-content', 'gaeste')


def req(url, method='GET', body=None, headers=None):
    h = {'Content-Type': 'application/json', **(headers or {})}
    r = urllib.request.Request(url, method=method, headers=h,
                               data=None if body is None else json.dumps(body).encode())
    with urllib.request.urlopen(r) as resp:
        t = resp.read()
        return json.loads(t) if t else None


MGMT = {'Authorization': 'Bearer proxy-injected'}
def sql(q):
    return req(f'https://api.supabase.com/v1/projects/{REF}/database/query', 'POST', {'query': q}, MGMT)


def main():
    if sys.argv[1:] != ['reset']:
        print(__doc__); sys.exit(1)
    keys = req(f'https://api.supabase.com/v1/projects/{REF}/api-keys?reveal=true', headers=MGMT)
    k = next(x['api_key'] for x in keys if x.get('type') == 'secret')
    A = {'apikey': k, 'Authorization': 'Bearer ' + k}
    base = f'https://{REF}.supabase.co'

    rows = sql("select u.id, u.email from auth.users u where u.email like 'probe__@sprachweg.ma'")
    have = {r['email']: r['id'] for r in rows}
    liste = []
    for i in range(1, N + 1):
        nr = f'{i:02d}'
        email, label = f'probe{nr}@sprachweg.ma', f'Gast {nr}'
        code = 'Probe-' + ''.join(secrets.choice('23456789') for _ in range(6))
        if email in have:
            req(f'{base}/auth/v1/admin/users/{have[email]}', 'PUT', {'password': code}, A)
            uid = have[email]
        else:
            uid = req(f'{base}/auth/v1/admin/users', 'POST',
                      {'email': email, 'password': code, 'email_confirm': True,
                       'user_metadata': {'full_name': label}}, A)['id']
        liste.append((nr, email, code, uid, label))

    ids = ', '.join(f"'{u}'" for *_, u, _ in liste)
    # Sprachaufnahmen der Gäste im Speicher löschen
    paths = [r['path'] for r in (sql(f'select path from public.submissions where user_id in ({ids})') or [])]
    if paths:
        req(f'{base}/storage/v1/object/sprechen', 'DELETE', {'prefixes': paths}, A)
    case = ' '.join(f"when '{u}' then '{l}'" for *_, u, l in liste)
    sql(f"""
      delete from public.answers         where user_id in ({ids});
      delete from public.submissions     where user_id in ({ids});
      delete from public.hw_closed       where user_id in ({ids});
      delete from public.hw_due_override where user_id in ({ids});
      update public.profiles set is_guest = true, needs_name = true, must_change_password = false,
             role = 'student', guest_label = case id::text {case} end,
             full_name = case id::text {case} end
       where id in ({ids});""")
    # alle bestehenden Sitzungen der Gäste beenden (alte Gruppe fliegt raus)
    sql(f'delete from auth.sessions where user_id in ({ids})')

    os.makedirs(OUT, exist_ok=True)
    f = os.path.join(OUT, f'gaeste_{datetime.date.today()}.csv')
    with open(f, 'w', newline='') as fh:
        w = csv.writer(fh); w.writerow(['Nr', 'E-Mail', 'Code'])
        for nr, email, code, *_ in liste: w.writerow([nr, email, code])
    for nr, email, code, *_ in liste: print(nr, email, code)
    print('→', os.path.abspath(f))


if __name__ == '__main__':
    main()
