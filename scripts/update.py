"""每日更新:1) 下載內政部實價登錄季資料並統計各案農地交易 2) 偵測 watch_urls 網頁是否變動 3) 有變動則寫 changes.md"""
import csv, hashlib, io, json, os, sys, zipfile, datetime as dt
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PJ = os.path.join(ROOT, 'data', 'projects.json')
ST = os.path.join(ROOT, 'data', 'state.json')
SQM_PER_PING = 3.305785

def get(url, timeout=60):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 tw-land-tracker'})
    return urllib.request.urlopen(req, timeout=timeout).read()

def seasons(n=12):
    t = dt.date.today(); y, q = t.year - 1911, (t.month - 1) // 3 + 1
    for _ in range(n):
        yield f'{y}S{q}'
        q -= 1
        if q == 0: y, q = y - 1, 4

def roc_date(s):
    s = s.strip()
    if len(s) < 7: return None
    try: return f'{int(s[:-4]) + 1911:04d}-{s[-4:-2]}-{s[-2:]}'
    except ValueError: return None

def load_rows(city_code):
    rows = []
    for s in seasons():
        try:
            z = zipfile.ZipFile(io.BytesIO(get(f'https://plvr.land.moi.gov.tw/DownloadSeason?season={s}&type=zip&fileName=lvr_landcsv.zip')))
            name = f'{city_code.lower()}_lvr_land_a.csv'
            if name not in z.namelist(): continue
            txt = z.read(name).decode('utf-8-sig')
            rows += list(csv.DictReader(io.StringIO(txt)))[1:]  # 第2列為英文欄名
        except Exception as e:
            print('skip', s, e, file=sys.stderr)
    return rows

def num(x):
    try: return float(x)
    except (TypeError, ValueError): return None

def is_farm(r):
    z = (r.get('都市土地使用分區') or '') + (r.get('非都市土地使用分區') or '') + (r.get('非都市土地使用編定') or '')
    return '農' in z and '土地' in (r.get('交易標的') or '')

def main():
    data = json.load(open(PJ, encoding='utf-8'))
    state = json.load(open(ST)) if os.path.exists(ST) else {}
    changes, cache = [], {}
    os.makedirs(os.path.join(ROOT, 'data', 'prices'), exist_ok=True)
    for p in data['projects']:
        pf = p.get('price_filter')
        if pf and not p.get('demo'):
            cc = pf['city_code']
            cache.setdefault(cc, load_rows(cc))
            tx = []
            for r in cache[cc]:
                if pf.get('town') and r.get('鄉鎮市區') != pf['town']: continue
                if pf.get('keywords') and not any(k in (r.get('土地位置建物門牌') or '') for k in pf['keywords']): continue
                if not is_farm(r): continue
                d = roc_date(r.get('交易年月日', ''))
                area, total = num(r.get('土地移轉總面積平方公尺')), num(r.get('總價元'))
                if not (d and area and total): continue
                sqm = total / area
                tx.append({'date': d, 'sqm': round(sqm), 'ping': round(sqm * SQM_PER_PING), 'area': area})
            out = os.path.join(ROOT, 'data', 'prices', p['id'] + '.json')
            new = json.dumps({'tx': sorted(tx, key=lambda x: x['date'])}, ensure_ascii=False)
            old = open(out, encoding='utf-8').read() if os.path.exists(out) else ''
            if new != old:
                open(out, 'w', encoding='utf-8').write(new)
                changes.append(f'- {p["name"]}:實價登錄資料更新,共 {len(tx)} 筆農地交易')
        for u in p.get('watch_urls', []):
            try:
                h = hashlib.sha256(get(u)).hexdigest()
                if state.get(u) and state[u] != h: changes.append(f'- {p["name"]}:網頁內容有變動 {u}')
                state[u] = h
            except Exception as e:
                print('watch fail', u, e, file=sys.stderr)
    data['updated'] = dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).strftime('%Y-%m-%d %H:%M')
    json.dump(data, open(PJ, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(state, open(ST, 'w'), indent=1)
    cf = os.path.join(ROOT, 'changes.md')
    if changes: open(cf, 'w', encoding='utf-8').write('\n'.join(changes))
    elif os.path.exists(cf): os.remove(cf)

main()
