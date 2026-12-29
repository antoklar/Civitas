"""Build public/data/state-finance.json from the Census Bureau's Annual Survey of
State Government Finances summary tables (1992-2018).

Usage: python3 scripts/build-state-finance.py <folder of raw Census files> <out.json>
Raw files: census.gov state finance tables (e.g. 05_assgf.xls, 2016_assgf.xlsx,
2018_ASFIN_State_Totals.xlsx, SGF_2013_SGF003.csv). An archived copy of all of them
is in github.com/jacobkap/government_finances (data/raw). 1998 is skipped: that
year's file uses item codes instead of labels.
Output: {meta, years:[...], states:{TX:{education:[millions per year]...}}}.
Years 2019+ come live from the Census API via /api/money?op=trends.
"""
import pandas as pd, re, json, glob, os, sys, csv
RAW=sys.argv[1]
ST={'AL':'Alabama','AK':'Alaska','AZ':'Arizona','AR':'Arkansas','CA':'California','CO':'Colorado','CT':'Connecticut','DE':'Delaware','FL':'Florida','GA':'Georgia','HI':'Hawaii','ID':'Idaho','IL':'Illinois','IN':'Indiana','IA':'Iowa','KS':'Kansas','KY':'Kentucky','LA':'Louisiana','ME':'Maine','MD':'Maryland','MA':'Massachusetts','MI':'Michigan','MN':'Minnesota','MS':'Mississippi','MO':'Missouri','MT':'Montana','NE':'Nebraska','NV':'Nevada','NH':'New Hampshire','NJ':'New Jersey','NM':'New Mexico','NY':'New York','NC':'North Carolina','ND':'North Dakota','OH':'Ohio','OK':'Oklahoma','OR':'Oregon','PA':'Pennsylvania','RI':'Rhode Island','SC':'South Carolina','SD':'South Dakota','TN':'Tennessee','TX':'Texas','UT':'Utah','VT':'Vermont','VA':'Virginia','WA':'Washington','WV':'West Virginia','WI':'Wisconsin','WY':'Wyoming'}
NAME2AB={v.upper():k for k,v in ST.items()}
for k in ST: NAME2AB[k]=k
KEYS={'total revenue':'revenue','taxes':'taxes','total taxes':'taxes','total expenditure':'total','general expenditure':'general',
 'education':'education','public welfare':'welfare','hospitals':'hospitals','health':'health','highways':'highways',
 'police protection':'police','correction':'correction','natural resources':'natural','parks and recreation':'parks',
 'governmental administration':'admin','government administration':'admin','interest on general debt':'interest',
 'other and unallocable':'other','insurance trust expenditure':'insurance','debt at end of fiscal year':'debt',
 # Where general revenue comes from, and which taxes.
 'general revenue':'genrev','intergovernmental revenue':'intergov','current charge':'charges','current charges':'charges',
 'miscellaneous general revenue':'misc',
 'general sales':'sales','general sales and gross receipts taxes':'sales','selective sales':'selsales',
 'selective sales and gross receipts taxes':'selsales','license taxes':'license','individual income tax':'income',
 'individual income taxes':'income','individual income':'income','corporate income tax':'corp',
 'corporation net income taxes':'corp','corporation net income':'corp','other taxes':'othertax','all other taxes':'othertax'}
def norm(s):
  s=str(s).strip().lower(); s=re.sub(r'\(\d\)','',s).strip(); s=re.sub(r'\s+',' ',s)
  s=s.replace('general expenditure, by function: - ','').replace('total expenditure - general expenditure','general expenditure')
  return s
def stab(v):
  v=str(v).strip().rstrip('*').upper()
  return NAME2AB.get(v)
def num(v):
  try:
    f=float(str(v).replace(',',''))
    return None if f!=f else int(round(f))
  except: return None
out={}  # out[ST][key][year]=thousands
def put(ab,key,yr,val):
  if ab and key and val is not None:
    d=out.setdefault(ab,{}).setdefault(key,{})
    if str(yr) not in d: d[str(yr)]=val
def wide(df,yr):
  hdr=None
  for r in range(min(8,len(df))):
    if sum(1 for c in df.iloc[r] if stab(c))>=5: hdr=r;break
  if hdr is None: return False
  if sum(1 for c in df.iloc[hdr] if stab(c))<5: return False
  cols={j:stab(c) for j,c in enumerate(df.iloc[hdr]) if stab(c)}
  for i in range(hdr+1,len(df)):
    k=KEYS.get(norm(df.iat[i,0]))
    if not k: continue
    for j,ab in cols.items(): put(ab,k,yr,num(df.iat[i,j]))
  return True
def blocks(df,yr):
  cur=None
  for i in range(len(df)):
    lab=df.iat[i,0]
    if stab(lab): cur=stab(lab); continue
    k=KEYS.get(norm(lab))
    if cur and k:
      for j in range(1,min(4,df.shape[1])):
        v=num(df.iat[i,j])
        if v is not None: put(cur,k,yr,v); break
for f in sorted(glob.glob(RAW+'/*.xls*')):
  b=os.path.basename(f); m=re.match(r'(\d+)',b); y=int(m.group(1)); yr=y if y>1000 else (1900+y if y>=90 else 2000+y)
  if yr==1998: continue
  for df in pd.read_excel(f,header=None,sheet_name=None).values():
    if not wide(df,yr): blocks(df,yr)
for f in glob.glob(RAW+'/SGF_201[34]*.csv'):
  for row in list(csv.reader(open(f,encoding='latin-1')))[2:]:
    ab=stab(row[2]); k=KEYS.get(norm(row[8]))
    put(ab,k,int(row[4]),num(row[9]))
rows=list(csv.reader(open(RAW+'/SGF_2012_SGF001.csv',encoding='latin-1')))
labs=rows[1]
for row in rows[2:]:
  ab=stab(row[2])
  for j,l in enumerate(labs):
    l2=norm(l.split(' - ')[-1]) if 'Function' in l else norm(l)
    k=KEYS.get(l2) if ('Function' in l or l2 in ('total revenue','total expenditure','debt at end of fiscal year')) else None
    if l.strip().startswith('Total Revenue - General Revenue'): k=KEYS.get(norm(l.split(' - ')[-1]))
    if re.search(r'General Revenue - (Total )?Taxes$',l.strip()): k='taxes'
    if l.strip()=='Total Expenditure - General Expenditure': k='general'
    put(ab,k,2012,num(row[j]))
years=sorted({int(y) for s_ in out.values() for k in s_.values() for y in k})
compact={a:{k:[(round(v[str(y)]/1000) if str(y) in v else None) for y in years] for k,v in s_.items()} for a,s_ in out.items()}
meta={"units":"millions of current dollars","source":"U.S. Census Bureau, Annual Survey of State Government Finances (state governments only)"}
json.dump({"meta":meta,"years":years,"states":compact},open(sys.argv[2],'w'),separators=(',',':'))
print('states:',len(out),'years:',years)
