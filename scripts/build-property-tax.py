"""Build public/data/ptax/<county>.json from the Texas Comptroller's
"Tax Rates and Levies" spreadsheets (comptroller.texas.gov/taxes/property-tax/rates).

Usage: python3 scripts/build-property-tax.py <folder with the .xlsx files> public/data/ptax
Files are matched by name: <year>-school-district-, <year>-city-, <year>-county-
and <year>-special-district-rates-levies.xlsx (any prefix before the year is fine).
Add a year's four files and re-run to extend the history.

Each county file lists every taxing unit that taxes property in that county:
{county, cad, years:[...], units:[{id, name, type, rate:{year:total rate per $100},
 mo, is, nnr, var}]}.
mo/is: maintenance & operations and debt (interest & sinking) parts of the rate;
nnr: no-new-revenue rate; var: voter-approval rate. Rates are dollars per $100 of taxable value.
"""
import sys, os, re, glob, json
import pandas as pd

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
TYPES = {'school-district': 'school', 'city': 'city', 'county': 'county', 'special-district': 'special'}

def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', str(s).lower()).strip('-')

def num(v):
    try:
        f = float(v)
        return None if f != f else round(f, 6)
    except (TypeError, ValueError):
        return None

def detail_sheet(path):
    xl = pd.ExcelFile(path)
    name = next(n for n in xl.sheet_names if n.strip().lower() == 'detail') if any(n.strip().lower() == 'detail' for n in xl.sheet_names) else xl.sheet_names[0]
    raw = xl.parse(name, header=None, nrows=12)
    for i in range(len(raw)):
        if 'COUNTY NAME' in [re.sub(r'\s+', ' ', str(c)).strip().upper() for c in raw.iloc[i]]:
            df = xl.parse(name, header=i)
            df.columns = [re.sub(r'\s+', ' ', str(c)).strip().upper().replace('M & O', 'M&O').replace('I & S', 'I&S') for c in df.columns]
            return df
    raise ValueError(f'no header in {path}')

def col(df, *patterns, exclude=None):
    for p in patterns:
        for c in df.columns:
            if re.search(p, c) and not (exclude and re.search(exclude, c)):
                return c
    return None

counties = {}   # county -> {cad, units:{id: unit}}
years = set()
for path in sorted(glob.glob(os.path.join(SRC, '*.xlsx'))):
    m = re.search(r'(20\d\d)-(school-district|city|county|special-district)-rates-levies', os.path.basename(path))
    if not m:
        continue
    year, kind = int(m.group(1)), TYPES[m.group(2)]
    years.add(year)
    df = detail_sheet(path)
    name_col = col(df, r'^TAXING UNIT NAME$', r'^TU NAME$')
    rate_col = col(df, r'^TOTAL COUNTY TAX RATE$') if kind == 'county' else col(df, r'^TOTAL TAX RATE$')
    nnr_col, var_col = col(df, r'NO-NEW-REVENUE'), col(df, r'VOTER-APPROVAL')
    mo_cols = [c for c in df.columns if 'M&O' in c and 'TOTAL' not in c and 'TAXABLE' not in c]
    is_cols = [c for c in df.columns if 'I&S' in c and 'TOTAL' not in c and 'TAXABLE' not in c]
    for _, r in df.iterrows():
        county = re.sub(r'\s+County$', '', str(r.get('COUNTY NAME', '')).replace('*', '').strip(), flags=re.I)
        county = {'LaSalle': 'La Salle'}.get(county, county)
        uid = str(r.get('TAXING UNIT ID', '')).strip()
        if not county or county == 'nan' or not uid or uid == 'nan' or num(r.get(rate_col)) is None:
            continue
        uid = uid[:10]
        name = f'{county} County' if kind == 'county' else str(r.get(name_col, '')).strip()
        flag = ('college-area' if '**' in name else 'not-reported') if '*' in name else None
        name = re.sub(r'\s*\*+\s*$', '', name).strip()
        c = counties.setdefault(county, {'cad': str(r.get('CAD NAME', '')).strip(), 'units': {}})
        u = c['units'].setdefault(uid, {'id': uid, 'name': name, 'type': kind, 'rate': {}, 'mo': {}, 'is': {}, 'nnr': {}, 'var': {}})
        if year >= max(int(y) for y in (list(u['rate']) or [year])):
            u['name'] = name  # keep the newest spelling
            if flag: u['flag'] = flag
            else: u.pop('flag', None)
        y = str(year)
        if flag == 'not-reported' and not num(r.get(rate_col)):
            continue  # the appraisal district didn't report this unit's rate this year
        u['rate'][y] = num(r.get(rate_col))
        u['mo'][y] = num(sum((num(r.get(c)) or 0) for c in mo_cols)) if mo_cols else None
        u['is'][y] = num(sum((num(r.get(c)) or 0) for c in is_cols)) if is_cols else None
        u['nnr'][y] = num(r.get(nnr_col)) if nnr_col else None
        u['var'][y] = num(r.get(var_col)) if var_col else None

# A unit's ID sometimes changes between years (e.g. The Woodlands Township).
# Fold same-named units of the same type together when their years don't overlap.
for c in counties.values():
    by = {}
    for uid, u in list(c['units'].items()):
        key = re.sub(r'[^a-z0-9]', '', u['name'].lower())
        if key in by and not set(by[key]['rate']) & set(u['rate']):
            keep = by[key]
            for k in ('rate', 'mo', 'is', 'nnr', 'var'):
                keep[k].update(u[k])
            if max(u['rate'], key=int) > max(set(keep['rate']) - set(u['rate']), key=int):
                keep['id'], keep['type'] = u['id'], u['type']  # newest ID and type win
            del c['units'][uid]
        else:
            by.setdefault(key, u)

order = {'county': 0, 'city': 1, 'school': 2, 'special': 3}
index = []
for county, c in sorted(counties.items()):
    units = sorted(c['units'].values(), key=lambda u: (order[u['type']], u['name']))
    for u in units:  # drop empty per-year maps to keep files small
        for k in ('mo', 'is', 'nnr', 'var'):
            u[k] = {y: v for y, v in u[k].items() if v is not None}
    doc = {'county': county, 'cad': c['cad'], 'years': sorted(years), 'units': units,
           'source': 'Texas Comptroller of Public Accounts, Tax Rates and Levies'}
    with open(os.path.join(OUT, f'{slug(county)}.json'), 'w') as f:
        json.dump(doc, f, separators=(',', ':'))
    index.append(county)
with open(os.path.join(OUT, 'index.json'), 'w') as f:
    json.dump({'years': sorted(years), 'counties': index}, f, separators=(',', ':'))
print(len(index), 'counties', sorted(years))
