"""Regenerates the v1 datasets (data/meta.json, regions.json, divisions.json, subdivisions.json,
localities.json) from intermediate extracts of the original sources.

This is a one-off provenance script kept for transparency: v1 of the dataset was built with it
(as a single cameroon.json, later split into one file per level). Day-to-day changes are made
by editing the files in data/ directly (see CONTRIBUTING.md); never rerun this over them.

Usage: python3 build_from_sources.py <extracts_dir> <output_dir>
<extracts_dir> holds ocha.json (P-codes, names, centroids), alias.json (spelling variants)
and vil.json (BUCREP localities per subdivision P-code), extracted from the OCHA COD-AB
and BUCREP RGPH 2005 data as packaged by cameroon-locations (MIT).
"""
import json,os,re,unicodedata,sys
src=sys.argv[1]
ocha=json.load(open(os.path.join(src,'ocha.json')))
alias=json.load(open(os.path.join(src,'alias.json')))
vil=json.load(open(os.path.join(src,'vil.json')))
by={r['pcode']:r for r in ocha}

def norm(s):
    s=unicodedata.normalize('NFD',s.lower())
    s=''.join(c for c in s if unicodedata.category(c)!='Mn')
    return re.sub(r'[^a-z0-9]','',s)
def slug(s):
    s=unicodedata.normalize('NFD',s.lower())
    s=''.join(c for c in s if unicodedata.category(c)!='Mn')
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')

REGIONS={ # iso, en, fr, capital, capital lat,lng
 'CM001':('CM-AD','Adamawa','Adamaoua','Ngaoundéré',7.3277,13.5847),
 'CM002':('CM-CE','Centre','Centre','Yaoundé',3.8480,11.5021),
 'CM003':('CM-ES','East','Est','Bertoua',4.5774,13.6846),
 'CM004':('CM-EN','Far North','Extrême-Nord','Maroua',10.5910,14.3159),
 'CM005':('CM-LT','Littoral','Littoral','Douala',4.0511,9.7679),
 'CM006':('CM-NO','North','Nord','Garoua',9.3014,13.3977),
 'CM007':('CM-NW','North-West','Nord-Ouest','Bamenda',5.9597,10.1460),
 'CM008':('CM-OU','West','Ouest','Bafoussam',5.4781,10.4176),
 'CM009':('CM-SU','South','Sud','Ebolowa',2.9156,11.1544),
 'CM010':('CM-SW','South-West','Sud-Ouest','Buea',4.1527,9.2410),
}
DIV_FR_FIX={'Lekié':'Lékié'}
DIV_EN={'Haute-Sanaga':'Upper Sanaga','Haut-Nyong':'Upper Nyong','Haut-Nkam':'Upper Nkam','Hauts-Plateaux':'Upper Plateau',
 'Océan':'Ocean','Vallée-du-Ntem':'Ntem Valley','Moungo':'Mungo'}
DIV_CAP={'Djérem':'Tibati','Faro-et-Déo':'Tignère','Mayo-Banyo':'Banyo','Mbéré':'Meiganga','Vina':'Ngaoundéré',
'Haute-Sanaga':'Nanga-Eboko','Lékié':'Monatélé','Mbam-et-Inoubou':'Bafia','Mbam-et-Kim':'Ntui','Mefou-et-Afamba':'Mfou',
'Mefou-et-Akono':'Ngoumou','Mfoundi':'Yaoundé','Nyong-et-Kellé':'Éséka','Nyong-et-Mfoumou':'Akonolinga',"Nyong-et-So'o":'Mbalmayo',
'Boumba-et-Ngoko':'Yokadouma','Haut-Nyong':'Abong-Mbang','Kadey':'Batouri','Lom-et-Djérem':'Bertoua',
'Diamaré':'Maroua','Logone-et-Chari':'Kousséri','Mayo-Danay':'Yagoua','Mayo-Kani':'Kaélé','Mayo-Sava':'Mora','Mayo-Tsanaga':'Mokolo',
'Moungo':'Nkongsamba','Nkam':'Yabassi','Sanaga-Maritime':'Édéa','Wouri':'Douala',
'Bénoué':'Garoua','Faro':'Poli','Mayo-Louti':'Guider','Mayo-Rey':'Tcholliré',
'Boyo':'Fundong','Bui':'Kumbo','Donga-Mantung':'Nkambe','Menchum':'Wum','Mezam':'Bamenda','Momo':'Mbengwi','Ngo-Ketunjia':'Ndop',
'Bamboutos':'Mbouda','Haut-Nkam':'Bafang','Hauts-Plateaux':'Baham','Koung-Khi':'Bandjoun','Menoua':'Dschang','Mifi':'Bafoussam',
'Ndé':'Bangangté','Noun':'Foumban',
'Dja-et-Lobo':'Sangmélima','Mvila':'Ebolowa','Océan':'Kribi','Vallée-du-Ntem':'Ambam',
'Fako':'Limbe','Kupe-Manenguba':'Bangem','Lebialem':'Menji','Manyu':'Mamfe','Meme':'Kumba','Ndian':'Mundemba'}

def div_en(fr):
    if fr in DIV_EN: return DIV_EN[fr]
    return fr.replace('-et-',' and ')

def coord(r): return {'lat':round(r['lat'],5),'lng':round(r['lon'],5)}

def aliases_for(pc,names):
    seen={norm(n) for n in names}; out=[]
    for a in alias.get(pc,[]):
        if a.isupper() and len(a)>3: a=titlecase(a)
        k=norm(a)
        if k and k not in seen: seen.add(k); out.append(a)
    return out

ROMAN=re.compile(r'^(?:X{0,3})(?:IX|IV|V?I{0,3})$')
SMALL={'de','du','des','la','le','les','et','d','l','of','and','the','au','aux','sur','en'}
def tc_word(w,first):
    if not w: return w
    if ROMAN.match(w) and w: return w
    if re.match(r'^\d+[A-Z]?$',w): return w
    if len(w)==1 and w.isalpha(): return w
    lw=w.lower()
    if not first and lw in SMALL: return lw
    return lw[0].upper()+lw[1:]
def titlecase(s):
    s=re.sub(r'\s+',' ',s.strip())
    s=re.sub(r'\s*-\s*','-',s)
    s=re.sub(r'\s*/\s*',' / ',s)
    tokens=re.split(r"([ \-/'’(),.])",s)
    out=[];first=True;prev=''
    for t in tokens:
        if re.match(r"^[ \-/'’(),.]$",t) or t=='':
            out.append(t);
            if t: prev=t
            continue
        if prev in ("'","’") and t.lower()=='s': out.append('s')
        else: out.append(tc_word(t,first or prev in '(-/'))
        first=False; prev=t
    return ''.join(out)

def clean(n):
    n=re.sub(r'(\S)\(',r'\1 (',n)
    n=re.sub(r',(\S)',r', \1',n)
    if n.count('(')>n.count(')'): n+=')'
    n=re.sub(r'\(\s+','(',n); n=re.sub(r'\s+\)',')',n)
    n=re.sub(r'\bPk\b','PK',n)
    return re.sub(r'\s+',' ',n).strip()
regions=[];divisions=[];subs=[];locs=[]
for pc,(iso,en,fr,cap,clat,clng) in REGIONS.items():
    r=by[pc]
    regions.append({'id':pc,'iso':iso,'slug':slug(en),'name':{'en':en,'fr':fr},'capital':cap,
        'capitalCoordinates':{'lat':clat,'lng':clng},'coordinates':coord(r)})
for r in ocha:
    pc=r['pcode']
    if len(pc)==8:
        fr=DIV_FR_FIX.get(r['names'][0],r['names'][0]); en=div_en(fr)
        d={'id':pc,'regionId':pc[:5],'slug':slug(fr),'name':{'en':en,'fr':fr},'capital':DIV_CAP[fr],'coordinates':coord(r)}
        al=aliases_for(pc,[fr,en])
        if al: d['aliases']=al
        divisions.append(d)
    elif len(pc)==11:
        fr=r['names'][0]; en=r['names'][1] if len(r['names'])>1 else fr
        s={'id':pc,'divisionId':pc[:8],'regionId':pc[:5],'slug':slug(en),'name':{'en':en,'fr':fr},'coordinates':coord(r)}
        al=aliases_for(pc,[fr,en])
        if al: s['aliases']=al
        subs.append(s)
# slugs unique
assert len({s['slug'] for s in subs})==len(subs), [x for x in subs if [y['slug'] for y in subs].count(x['slug'])>1]

CITY_SUBS=['Yaoundé I','Yaoundé II','Yaoundé III','Yaoundé IV','Yaoundé V','Yaoundé VI','Yaoundé VII',
 'Douala I','Douala II','Douala III','Douala IV','Douala V','Douala VI',
 'Bafoussam I','Bafoussam II','Bafoussam III','Bamenda I','Bamenda II','Bamenda III',
 'Garoua I','Garoua II','Garoua III','Maroua I','Maroua II','Maroua III',
 'Ngaoundéré I','Ngaoundéré II','Ngaoundéré III','Bertoua I','Bertoua II','Ebolowa I','Ebolowa II',
 'Buéa','Limbé I','Limbé II','Limbé III','Kumba I','Kumba II','Kumba III',
 'Kribi I','Kribi II','Nkongsamba I','Nkongsamba II','Nkongsamba III','Edéa I','Edéa II',
 'Dschang','Kousséri','Mbalmayo','Sangmélima','Foumban']
name2pc={s['name']['fr']:s['id'] for s in subs}
for n in CITY_SUBS:
    pc=name2pc[n]; seen=set(); i=0
    for raw in vil.get(pc,[]):
        nm=clean(titlecase(raw)); k=norm(nm)
        if not k or k in seen: continue
        seen.add(k); i+=1
        locs.append({'id':f'{pc}-{i:03d}','subdivisionId':pc,'name':{'en':nm,'fr':nm}})
meta={'$schema':'./schema/meta.schema.json','dataVersion':'1.0.0','updated':'2026-12-11','country':{'iso':'CM','name':{'en':'Cameroon','fr':'Cameroun'}},
  'counts':{'regions':len(regions),'divisions':len(divisions),'subdivisions':len(subs),'localities':len(locs)},
  'idScheme':'Regions, divisions and subdivisions use OCHA COD-AB P-codes (CMrrr, CMrrrddd, CMrrrdddsss). Localities use <subdivisionId>-<nnn>. IDs are stable and never reused.',
  'sources':[
   {'name':'OCHA COD-AB Cameroon (Institut National de Cartographie / OCHA)','use':'P-codes, region/division/subdivision names, centroids','license':'CC BY-IGO 3.0','url':'https://data.humdata.org/dataset/cod-ab-cmr'},
   {'name':'BUCREP, 3e RGPH 2005, Répertoire actualisé des villages du Cameroun','use':'Localities (quarters and villages) of major-city subdivisions','license':'Government publication, facts republished with attribution','url':'https://ins-cameroun.cm/'},
   {'name':'cameroon-locations (MIT), used as the machine-readable intermediate for both sources above','use':'Extraction','license':'MIT','url':'https://github.com/jeremyosih/cameroon-locations'}]}
out=sys.argv[2]
os.makedirs(out,exist_ok=True)
for name,value in [('meta',meta),('regions',regions),('divisions',divisions),('subdivisions',subs),('localities',locs)]:
    with open(os.path.join(out,name+'.json'),'w',encoding='utf-8') as f:
        json.dump(value,f,ensure_ascii=False,indent=2); f.write(chr(10))
print(meta['counts'])
