import re
from shelf_text import *
SCH={'abjuration':'abj','divination':'div','enchantment':'enc','conjuration':'con','evocation':'evo','illusion':'ill','necromancy':'nec','transmutation':'trs'}
S='('+'|'.join(SCH)+')'
OLD=re.compile(r'^(\d)\s?(?:st|nd|rd|th)[ -]?level '+S+r'(.*)$',re.I);CAN=re.compile('^'+S+r' cantrip(.*)$',re.I);NEW=re.compile(r'^Level (\d) '+S+r'\s*(\(.*)?$',re.I)
F=re.compile(r'^(Casting Time|Range|Components?|Duration)\s*[:;.]\s*(.*)$',re.I)
def head(t):
    t=re.sub(r'^[lI|]\s?st[ -]','1st-',t);t=re.sub(r'^[oO]th[ -]','6th-',t);t=re.sub(r'^Level [lI|] ','Level 1 ',t)
    for r,k in((OLD,0),(NEW,0),(CAN,1)):
        m=r.match(t)
        if m:return(0,m[1],m[2]) if k else(int(m[1]),m[2],m[3] or '')
def spells(pages,code):
    ls=[l for p in pages for l in p];at=[]
    for i,l in enumerate(ls):
        h=head(l.t)
        if h and any(F.match(q.t) for q in ls[i+1:i+4]):
            j=i
            while j>0 and i-j<3 and ls[j-1].pg==l.pg and ls[j-1].col==l.col and (ls[j-1].caps or(j==i and not F.match(ls[j-1].t) and len(ls[j-1].t)<40 and not ls[j-1].t.endswith('.'))) and (j==i or ls[j].gap<30 and abs(ls[j-1].x-ls[i].x)<60) and abs(ls[j-1].x-ls[i].x)<90:j-=1
            at.append((j,i,h))
    out=[]
    for n,(j,i,(lv,sch,rest)) in enumerate(at):
        last=n+1==len(at) or at[n+1][0]-i>160;end=at[n+1][0] if n+1<len(at) else min(len(ls),i+90);b=ls[i+1:end];name=title(' '.join(q.t for q in ls[j:i]));f={};k=0;cur=None
        while k<len(b) and not(cur=='duration' and not F.match(b[k].t) and (b[k].gap>21.5 or re.search(r'(Instantaneous|minutes?|hours?|rounds?|days?|dispelled|triggered|Special|turn)$',f[cur]))):
            m=F.match(b[k].t)
            if m:cur=m[1].lower().rstrip('s');cur={'component':'components'}.get(cur,cur);f[cur]=m[2]
            elif cur:f[cur]=glue(f[cur],b[k].t)
            else:rest+=' '+b[k].t
            k+=1
            if k>14:break
        b=b[k:]
        if last:
            for q,l in enumerate(b):
                if l.caps and q>2 and len(l.t)>4 and not re.match(r'^(STR|AC|HP|ACTIONS|TRAITS)',l.t):b=b[:q];break
        d=paras(b);t=fix(f.get('casting time',''));t=re.sub(r'^[Il] ','1 ',t);low=t.lower();rit='ritual' in (rest+t).lower();t=re.sub(r'\s*or Ritual$','',t,flags=re.I);T=re.sub(r'^1 (bonus action|action|reaction)',lambda m:m[1].title() if m[1]!='bonus action' else 'Bonus Action',t)
        tt='bonus' if 'bonus' in low else 'reaction' if 'reaction' in low else 'action' if 'action' in low else 'minute' if 'minute' in low else 'hour' if 'hour' in low else 'special'
        c=fix(f.get('components',''));m=re.search(r'\bM\b\s*\((.*?)\)?$',c,re.S);mat=m[1] if m else '';cost=re.search(r'([\d,]+)\+?\s*(?:gp|GP)',mat);pre=c.split('(')[0];dur=fix(f.get('duration',''))
        cls=[x for x in 'artificer bard cleric druid paladin ranger sorcerer warlock wizard'.split() if x in rest.lower()]
        out.append(dict(name=name,level=lv,school=SCH[sch.lower()],time=T,timeType=tt,range=fix(f.get('range','')),v='V' in pre,s='S' in pre,m=mat,cost=int(cost[1].replace(',','')) if cost else 0,consumed='consume' in mat,dur=dur,conc=dur.lower().startswith('concentration'),ritual=rit,desc=html(d),act=[dict(id='a1',type='utility',time=tt if tt in('action','bonus','reaction') else 'action')],classes=cls,_pg=ls[i].pg))
    return out

CL='ARTIFICER BARD CLERIC DRUID PALADIN RANGER SORCERER WARLOCK WIZARD'.split()
def lists(raw):
    """Class spell lists: pages of short names under headings such as BARD SPELLS. raw = [(page number, raw lines)]"""
    o={};cls=None
    for n,ls in raw:
        ls=[l for l in ls if l[3]<330];xs=sorted(l[1] for l in ls);cols=[]
        for x in xs:
            if not cols or x-cols[-1][-1]>45:cols.append([x])
            else:cols[-1].append(x)
        for c in cols:
            for t,*_ in sorted((l for l in ls if c[0]<=l[1]<=c[-1]),key=lambda l:l[2]):
                m=re.match(r'^('+'|'.join(CL)+r')(?: SPELLS?)?( LIST)?$',t.strip().upper())
                if m and caps(t):cls=m[1].lower();continue
                if cls and not caps(t):o.setdefault(re.sub('[^a-z]','',re.sub(r'\(.*','',t).lower()),set()).add(cls)
    return o

def table(raw):
    """Spell tables with the classes written out at the end of each row (Tasha's)."""
    o={}
    for n,ls in raw:
        for t,x,y,w,h in ls:
            if x<420 or x>900:pass
            row=sorted((q for q in ls if abs(q[2]+q[4]/2-y-h/2)<9),key=lambda q:q[1]);z=' '.join(q[0] for q in row);m=re.match(r"^(?:\d\w{0,2}\s+)?([A-Z][A-Za-z' -]+?)\s+"+S+r'\b(.*)$',z,re.I)
            if m:
                c={k.lower() for k in CL if k.lower() in m[3].lower()}
                if c:o.setdefault(re.sub('[^a-z]','',m[1].lower()),set()).update(c)
    return o
