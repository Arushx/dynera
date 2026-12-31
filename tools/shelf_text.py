"""Turns the page readings (one json per page: text lines with positions) into clean text in reading order. Used by shelf.py."""
import json,re,glob,os,collections
SMALL={'of','the','and','a','an','in','to','for','with','from','or','on','at','by','as','into','vs'}
def caps(s):
    a=[c for c in s if c.isalpha()];r=sum(c.isupper() for c in a)/max(1,len(a));return len(a)>=3 and (r>.88 or r>=.5 and len(a)>6 and bool(re.search('[a-z][A-Z]',s)))
def title(s):return mend(title0(s))
def title0(s):
    s=re.sub(r'\s+',' ',s).strip(' .:');o=[]
    for i,w in enumerate(s.split(' ')):
        l=w.lower()
        if i and l in SMALL:o.append(l);continue
        o.append('-'.join('/'.join(q[:1]+(q[1:2].upper()+q[2:] if q[:1] in '(' else q[1:]) if q[:1] in '(' else q[:1].upper()+q[1:] for q in p.split('/')) for p in l.split('-')))
    return re.sub(r'\b(Ii|Iii|Iv|Vi|Gp|Npc|Dm)\b',lambda m:m[0].upper(),' '.join(o)).replace('’',"'")
CY=str.maketrans('АВСЕНКМОРТХаеорсухн','ABCEHKMOPTXaeopcyxH')
class Line:
    __slots__=('t','x','y','w','h','pg','col','gap','ind','full','caps')
    def __repr__(s):return f'{s.pg}:{s.col} {s.x},{s.y} {s.t}'
FOOT=re.compile(r"^(\d{1,3}|(CHAPTER|APPENDIX|PART|CH\.?)\s*[\dA-F]*\b.*|.*\b(CHAPTER|APPENDIX) [\dA-F]+\b.*)$",re.I)
def page(f,n):
    d=json.load(open(f));raw=[]
    if not d['lines']:return []
    ys=[l[2] for l in d['lines']];top,bot=min(ys),max(ys)
    for t,x,y,w,h in d['lines']:
        t=t.translate(CY).replace('’',"'").replace('‘',"'").replace('“','"').replace('”','"').strip()
        if (y>max(1200,bot-45) or y<55) and (FOOT.match(t) or re.match(r'^[^a-z]*\d{1,3}[^a-z]*$',t)):continue
        if len(t)>4 and (h>w*1.2 or h>40 and (x<62 or x+w>930)):continue   # an artist's name up the side of a picture
        if y>max(1200,bot-32) and caps(t) and len(t)<48:continue
        if not t or (len(t)==1 and not t.isalnum() and t not in '•—'):continue
        raw.append([t,x,y,w,h])
    # the gutter: the emptiest x near the middle
    mid=min(range(455,546,3),key=lambda g:(sum(1 for r in raw if r[1]<g-4 and r[1]+r[3]>g+4),abs(g-500)))
    cols={};wide=[]
    for r in raw:
        if r[1]<mid-25 and r[1]+r[3]>mid+25:wide.append(r)
    cuts=sorted(r[2] for r in wide);out=[]
    band=lambda y:sum(1 for c in cuts if y>=c-6)
    for r in raw:
        w=r in wide;out.append((band(r[2]),0 if w else 1 if r[1]+r[3]/2<mid else 2,r))
    out.sort(key=lambda o:(o[0],o[1],o[2][2]));res=[]
    for k in sorted({(o[0],o[1]) for o in out}):
        g=sorted((o[2] for o in out if (o[0],o[1])==k),key=lambda r:r[2]+r[4]/2);rows=[]
        for r in g:
            c=r[2]+r[4]/2
            if rows and abs(c-rows[-1][0])<7.5 and not any(min(r[1]+r[3],q[1]+q[3])-max(r[1],q[1])>6 for q in rows[-1][1]):rows[-1][1].append(r)
            else:rows.append([c,[r]])
        ls=[]
        for c,rs in rows:
            rs.sort(key=lambda r:r[1]);L=Line();L.t=' '.join(r[0] for r in rs);L.x=rs[0][1];L.w=rs[-1][1]+rs[-1][3]-L.x;L.y=c;L.h=max(r[4] for r in rs);L.pg=n;L.col=k[1];L.caps=caps(L.t);ls.append(L)
        for i,L in enumerate(ls):
            near=[q for q in ls[max(0,i-9):i+10] if not q.caps and q.w>120] or [L]
            xs=collections.Counter(round(q.x/6) for q in near);base=min((v*6 for v,m in xs.items() if m>=max(2,len(near)*.2)),default=L.x)
            L.ind=L.x-base;R=sorted(q.x+q.w for q in near);L.full=L.x+L.w>R[int(len(R)*.6)]-45;L.gap=L.y-ls[i-1].y if i else 99
        res+=ls
    return res
VOC=collections.Counter()
def book(d,code):
    o=[]
    for f in sorted(glob.glob(f'{d}/{code}/*.json')):o.append(page(f,int(os.path.basename(f)[:-5])))
    for p in o:
        for l in p:
            if l.caps:continue
            ws=re.findall(r"[A-Za-z][A-Za-z'-]+",l.t)
            VOC.update(w.lower() for w in (ws[:-1] if l.t.endswith('-') else ws))
    return o
LET={'c':'geo','g':'c','e':'co','o':'ce','i':'lt','l':'it','t':'il','u':'n','n':'u','r':'k','k':'r','h':'n','b':'r','v':'y','y':'v','d':'o','s':'g'}
def mend(t):
    """Fixes words in a heading that the reader got one letter wrong in, using the words of the books themselves."""
    ws=t.split(' ');o=[]
    for w in ws:
        if o and re.fullmatch('[A-Za-z]+',w) and VOC[(o[-1]+w).lower()]>1 and (VOC[w.lower()]<2 or VOC[o[-1].lower()]<2):o[-1]=o[-1]+w.lower();continue
        k=w.lower()
        if re.fullmatch('[a-z]{5,}',k) and VOC[k]<1:
            c={k[:i]+r+k[i+1:] for i,x in enumerate(k) for r in LET.get(x,'')};c=sorted((x for x in c if VOC[x]>1),key=lambda x:-VOC[x])
            if c:w=c[0][:1].upper()+c[0][1:] if w[0].isupper() else c[0]
        o.append(w)
    return ' '.join(o)
def glue(a,b):
    if a.endswith('-') and b:
        m=re.search(r"([A-Za-z0-9']+)-$",a);n=re.match(r"[A-Za-z']+",b)
        if m and n:
            x,y=m[1],n[0]
            if x.isdigit() or b[0].isupper() or (VOC[(x+'-'+y).lower()]>VOC[(x+y).lower()]):return a+b
            return a[:-1]+b
        return a+b
    if a.endswith('—') or b.startswith('—'):return a+b
    return a+' '+b
FIX=[(r'^([A-Z][A-Za-z ]{1,30}), (?=(Melee|Ranged) (or Ranged )?(Weapon|Spell|Attack))',r'\1. '),(r'\bld(\d+)\b',r'1d\1'),(r'\bId(\d+)\b',r'1d\1'),(r'\b(\d+)dl(\d?)\b',lambda m:m[1]+'d1'+m[2]),(r'\b(\d+)d1O\b',r'\1d10'),(r'\bIO\b','10'),(r'\s+([,.;:!?])(?=\s|$)',r'\1'),(r'  +',' '),(r'\b(\d) (st|nd|rd|th)\b',r'\1\2')]
def fix(s):
    for a,b in FIX:s=re.sub(a,b,s)
    return s.strip()
RUN=re.compile(r"^([A-Z0-9][A-Za-z0-9'’,/+ -]{1,60}?(?: \([^)]{2,60}\))?)[.] (?=[A-Z\"(•])")
def runin(t):
    m=RUN.match(t)
    if not m:return None
    n=re.sub(r'\([^)]*\)','',m[1]);w=n.replace(',',' ').split()
    if len(w)>8 or any(x[0].islower() and x.lower() not in SMALL for x in w):return None
    if len(w)==1 and w[0].lower() in {'you','it','yes','no','hit','miss'}:return None
    return m[1]
def paras(ls):
    """Joins lines into paragraphs. Headings in capitals stand alone, marked with a leading #."""
    out=[];prev=None;k=0
    for l in ls:
        t=l.t
        if l.caps and len(t)>3 and not re.match(r'^[\d+(]',t):
            if out and out[-1][0]=='#' and prev is not None and prev.caps and l.gap<30:out[-1]+=' '+t
            else:out.append('# '+t)
            prev=l;continue
        bul=re.match(r'^[•·*▪◆♦]\s*(.*)',t);ends=prev is not None and re.search(r'[.!?:"\')]$',prev.t)
        lead=prev is not None and k==1 and not prev.full and prev.w<330 and t[:1].isupper() and not re.search(r'[.,:;-]$',prev.t)
        k+=1
        new=not out or out[-1][0]=='#' or bul or lead or (ends and (l.ind>=7 and prev.ind<7 or l.ind>=7 and not prev.full or l.gap>27 and l.gap<99 or runin(t) or re.match(r'^(At Higher Levels|Using a Higher|Cantrip Upgrade)',t) or (not prev.full and t[:1].isupper())))
        if bul:t='• '+bul[1]
        if new:out.append(t)
        else:out[-1]=glue(out[-1],t)
        prev=l
    return [('# '+title(p[2:])) if p[0]=='#' else fix(p) for p in out]
esc=lambda s:s.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
def html(ps):
    o=[];li=False
    for p in ps:
        if p.startswith('• '):
            if not li:o.append('<ul>');li=True
            o.append('<li>'+body(p[2:])+'</li>');continue
        if li:o.append('</ul>');li=False
        o.append('<h4>'+esc(p[2:])+'</h4>' if p[0]=='#' else '<p>'+body(p)+'</p>')
    if li:o.append('</ul>')
    return ''.join(o)
def body(p):
    n=runin(p);return f'<strong><em>{esc(n)}.</em></strong> {esc(p[len(n)+2:])}' if n else esc(p)
