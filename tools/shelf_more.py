"""Items, creatures, feats, subclasses, species and backgrounds. Used by shelf.py."""
import re,difflib
from shelf_text import *
flat=lambda s:re.sub('[^a-z0-9]','',s.lower().replace('é','e'))
def like(a,b):a,b=flat(a),flat(b);return a==b or (len(b)>5 and difflib.SequenceMatcher(None,a,b).ratio()>.93)
def clean(pages):return [l for p in pages for l in p if not(l.h>46 and len(l.t)<60) and not(l.caps and l.h<15 and len(l.t)>24 and l.y>1100 and l.gap>60)]
def sections(ls):
    """[heading, lines] pairs. Headings of two lines are joined."""
    o=[['',[]]];p=None
    for l in ls:
        if l.caps and len(flat(l.t))>2 and not re.match(r'^[\d+(•]',l.t):
            if p is not None and p.caps and not o[-1][1] and l.pg==p.pg and l.col==p.col and l.gap<29 and not re.match(r'^LEVEL \d',l.t):o[-1][0]+=' '+l.t
            else:o.append([l.t,[]]);o[-1].append(l)
        else:o[-1][1].append(l)
        p=l
    return [s for s in o if len(s)>2]
# ---------- items
KIND=r'(Wondrous Items?|Weapon|Armor|Ring|Rod|Staff|Wand|Potion|Scroll|Adventuring Gear|Instrument|Ammunition|Tattoo|Shield)'
RAR=r'(common|uncommon|rare|very rare|legendary|artifact|unique|rarity varies|rarity by [a-z ]+|unknown rarity)'
IT=re.compile(r'^'+KIND+r'\s*(\([^)]*\))?\s*[,.]\s*'+RAR+r'\b(.*)$',re.I)
def items(pages):
    ls=clean(pages);at=[]
    for i,l in enumerate(ls):
        if l.caps or not re.match('^'+KIND+r'\b',l.t,re.I):continue
        for n in(0,1,2):
            q=ls[i:i+1+n];t=fix(' '.join(x.t for x in q));m=IT.match(t)
            if m and t.count('(')==t.count(')'):break
            m=None
        if not m or not i:continue
        j=i
        while j>0 and i-j<3 and ls[j-1].pg==l.pg and ls[j-1].col==l.col and ls[j-1].caps and(j==i or ls[j].gap<30):j-=1
        if j==i:continue
        at.append((j,i,n,m,t))
    out=[]
    for k,(j,i,n,m,t) in enumerate(at):
        nx=at[k+1][0] if k+1<len(at) else len(ls);b=ls[i+n+1:min(nx,i+320)]
        # a large gap to the next item means the section ended: stop at the first heading that isn't part of this item
        if nx-i>130 or k+1==len(at):
            for q,l in enumerate(b):
                if l.caps and q>3 and l.h>19 and len(l.t)>5:b=b[:q];break
            b=b[:170]
        name=re.sub('^Loun','Ioun',title(' '.join(x.t for x in ls[j:i])));kd=m[1].lower();r=m[3].lower();sub=(m[2] or '').strip('()')
        kind={'weapon':'weapon','armor':'shield' if 'shield' in sub.lower() and 'medium' not in sub.lower() else 'armor','shield':'shield','potion':'consumable','scroll':'consumable','ammunition':'ammo'}.get(kd,'magic')
        d=paras(b);out.append(dict(name=name,kind=kind,sub=kd if kd in('ring','rod','staff','wand','potion','scroll') else 'wondrous' if kind=='magic' else '',base='',desc='<p><em>'+esc(t[:1].upper()+t[1:])+'</em></p>'+html(d),weight=0,cost=0,rarity=r if r in('common','uncommon','rare','very rare','legendary','artifact') else 'varies',attune='attunement' in m[4].lower(),dmg=None,vers=None,range=None,props=['mgc'],mastery=None,armor=None,magic=0,uses=None,act=[],fx=[],_pg=ls[i].pg))
    return out
# ---------- creatures
SZ=r'(Tiny|Small|Medium|Large|Huge|Gargantuan)';TY='aberration|beast|celestial|construct|dragon|elemental|fey|fiend|giant|humanoid|monstrosity|ooze|plant|undead'
CR=re.compile('^'+SZ+r'(?: or '+SZ+r')?\s+(.*?\b(?:'+TY+r')s?\b.*?)[,.]\s*((?:typically |any |unaligned|neutral|lawful|chaotic|usually ).*)$',re.I)
SEC={'TRAITS':'traits','ACTIONS':'actions','ACTION':'actions','BONUSACTIONS':'bonus','BONUSACTION':'bonus','REACTIONS':'reactions','REACTION':'reactions','LEGENDARYACTIONS':'legendary','MYTHICACTIONS':'legendary'}
AB=['str','dex','con','int','wis','cha'];SK=dict(acrobatics='acr',animalhandling='ani',arcana='arc',athletics='ath',deception='dec',history='his',insight='ins',intimidation='itm',investigation='inv',medicine='med',nature='nat',perception='prc',performance='prf',persuasion='per',religion='rel',sleightofhand='slt',stealth='ste',survival='sur')
DT='acid bludgeoning cold fire force lightning necrotic piercing poison psychic radiant slashing thunder'.split()
CO='blinded charmed deafened exhaustion frightened grappled incapacitated invisible paralyzed petrified poisoned prone restrained stunned unconscious'.split()
KEY=re.compile(r'^(Armor Class|AC|Hit Points|HP|Speed|Saving Throws|Skills|Damage Vulnerabilities|Vulnerabilities|Damage Resistances|Resistances|Damage Immunities|Immunities|Condition Immunities|Gear|Senses|Languages|Challenge|CR|Proficiency Bonus)\b[ :]*(.*)$')
def num(s):
    s=re.sub(r'[OoQ]','0',re.sub(r'[lI|]','1',s));m=re.search(r'\d+',s);return int(m[0]) if m else None
def creatures(pages,new):
    ls=clean(pages);at=[]
    for i,l in enumerate(ls):
        t=l.t;m=CR.match(t);n=1
        if not m and re.match('^'+SZ+r'\b',t) and i+1<len(ls) and not l.caps:m=CR.match(glue(t,ls[i+1].t));n=2
        if not m or not any(re.match(r'^(Armor Class|AC)\b',q.t) for q in ls[i+n:i+n+4]):continue
        j=i
        while j>0 and i-j<3 and ls[j-1].pg==l.pg and ls[j-1].col==l.col and ls[j-1].caps and(j==i or ls[j].gap<34 and abs(ls[j-1].x-ls[i].x)<70):j-=1
        at.append((j,i,n,m))
    out=[];taken=set()
    for k,(j,i,n,m) in enumerate(at):
        nx=at[k+1][0] if k+1<len(at) else len(ls);b=ls[i+n:min(nx,i+230)];y0=ls[j].y
        # two blocks stacked on the left, the first one going on at the top of the right side
        if not new and k+1<len(at) and ls[nx].pg==ls[i].pg and ls[nx].col==ls[i].col==1 and not any(flat(l.t).upper() in('ACTIONS','ACTION') for l in b):
            e=[l for l in ls[nx:nx+260] if l.pg==ls[i].pg and l.col==2 and l.y<ls[nx].y-12]
            if any(flat(l.t).upper()=='ACTIONS' for l in e) and not any(CR.match(l.t) for l in e):b=b+e;taken.update(id(l) for l in e)
        elif taken:b=[l for l in b if id(l) not in taken]
        up=[l for l in b if l.pg==ls[i].pg and ls[i].col==1 and l.col==2 and l.y<y0-22]
        fc=next((l for l in up if l.caps and len(l.t)>3),None)
        if not new and fc and flat(fc.t).upper() not in SEC and any(l.caps and flat(l.t).upper() not in SEC and len(l.t)>3 for l in up) and any(flat(l.t).upper() in SEC or 'Weapon Attack:' in l.t for l in b if l.pg==ls[i].pg and l.col==2 and l.y>y0-22):b=[l for l in b if l not in up]
        if new:b=[l for l in b if l.pg==ls[i].pg and not(ls[i].col==1 and l.col==2 and l.y<y0-22)]
        d=dict(name=title(' '.join(x.t for x in ls[j:i])),size=m[1].title(),type=re.search(TY,m[3],re.I)[0].lower(),align=m[4].strip().title().replace(' Or ',' or ').replace('Any ','any ').replace('(50% )',''),cr=None,ac=None,hp=None,hpf='',speed='',abilities={},saves={},skills={},senses='',languages='',traits=[],actions=[],bonus=[],reactions=[],legendary=[],_pg=ls[i].pg,_sub=m[3])
        K={};cur=None;q=0;tab=[]
        while q<len(b):
            t=re.sub(r'^Cha\w{3,5}ge\b','Challenge',re.sub(r'^Hit Po\w{3,4}\b','Hit Points',b[q].t));c=flat(t).upper();s=KEY.match(t)
            if c in SEC or (K.get('cr') and not s and not(cur in('languages','senses') and False) and not re.match(r'^(STR|DEX|CON|INT|WIS|CHA|MOD|SAVE)\b',t)):
                if c in SEC or cur in('cr','proficiency bonus'):break
            if s:
                cur=s[1].lower();cur={'armor class':'ac','hit points':'hp','challenge':'cr','damage vulnerabilities':'vulnerabilities','damage resistances':'resistances','damage immunities':'dimm'}.get(cur,cur);K[cur]=s[2]
                for x in re.finditer(r'\b(HP|CR|Initiative|Proficiency Bonus)\b[ :]*([^A-Z]+)',s[2]):
                    if x[1] in('HP','CR'):K.setdefault(x[1].lower(),x[2])
            elif re.search(r'\b(STR|DEX|CON|INT|WIS|CHA|MOD|SAVE)\b',t,re.I) and len(t)<60 or cur=='tab' or (cur=='speed' and re.match(r'^[\d(+\s\-–−)OlI]+$',t)):cur='tab';tab.append(t)
            elif cur:K[cur]=glue(K[cur],t)
            q+=1
            if q>45:break
        T=' '.join(tab)
        T=re.sub(r'[–−—]','-',T);T=re.sub(r'\bl(?=\d)','1',T).replace('(=','(-').replace(', (',' (');T=re.sub(r'(?<=\d)[.]|(?<= )[.] ','',T)
        T=re.sub(r'(?<=\d) (\d) (\d)\b',r' -\1 -\2',T) if new else T
        if new:
            for a in AB:
                x=re.search(r'\b'+a+r'[a-z.]{0,2}\s*(\d{1,2})\s*([+-]\s?\d+)\s*([+-]\s?\d+)',T,re.I)
                if x:
                    d['abilities'][a]=int(x[1]);mod=(int(x[1])-10)//2;sv=int(x[3].replace(' ',''))
                    if sv!=mod:d['saves'][a]=sv
            if len(d['abilities'])<6:
                z=re.findall(r'(\d{1,2})\s*([+-]\s?\d+)\s*([+-]?\s?\d+)',T);z=[(a,b,c if c.strip()[0] in '+-' else '-'+c.strip()) for a,b,c in z]
                if len(z)==6 and all((int(a)-10)//2==int(b.replace(' ','')) for a,b,c in z):
                    d['abilities']={k:int(q[0]) for k,q in zip(AB,z)};d['saves']={k:int(q[2].replace(' ','')) for k,q in zip(AB,z) if q[2]!=q[1]}
                else:
                    for a in AB:
                        x=re.search(r'\b'+a+r'[a-z.]{0,2}\s*(\d{1,2})\b',T,re.I)
                        if x and a not in d['abilities']:d['abilities'][a]=int(x[1])
                d['_t']=T
            d['abilities']={a:d['abilities'][a] for a in AB if a in d['abilities']}
        else:
            v=[int(x) for x in re.findall(r'(\d{1,2})\s*(?:\(|(?=[+-]))',re.sub(r'[Oo](?=\))','0',T))]
            if len(v)>=6:d['abilities']=dict(zip(AB,v[:6]))
            d['_t']=T
        d['ac']=num(K.get('ac',''));h=K.get('hp','');d['hp']=num(h.split('(')[0]);x=re.search(r'\(([^)]*)\)?',h);d['hpf']=fix(x[1]) if x else ''
        x=re.match(r'^(\d+)d(\d+)\s*[+]\s*(\d+)$',d['hpf'])   # a misread number shows up as dice that don't add to the total
        if x and d['abilities'].get('con') and d['hp']:
            n0=int(x[1]);cm=(d['abilities']['con']-10)//2*n0;half=n0*(int(x[2])+1)//2
            if half+int(x[3])!=d['hp'] and half+cm==d['hp']:d['hpf']=f'{n0}d{x[2]} + {cm}'
        x=re.search(r'(\d+/\d+|\d+)',K.get('cr',''));c=x[1] if x else None
        if c:d['cr']=int(c.split('/')[0])/int(c.split('/')[1]) if '/' in c else int(c)
        d['speed']=fix(K.get('speed',''));d['senses']=fix(K.get('senses',''));d['senses']=d['senses'][:1].upper()+d['senses'][1:];d['languages']=fix(K.get('languages','')).strip('—-– ')
        for x in re.finditer(r'\b(Str|Dex|Con|Int|Wis|Cha)\w*\s*\+\s?(\d+)',K.get('saving throws','')):d['saves'][x[1].lower()]=int(x[2])
        for x in re.finditer(r'([A-Z][A-Za-z ]+?)\s*\+\s?(\d+)',K.get('skills','')):
            z=SK.get(flat(x[1]))
            if z:d['skills'][z]=int(x[2])
        def types(s,o):
            s=s.lower();z=[w for w in o if w in s];return z
        imm=K.get('immunities','');z=types(K.get('dimm',imm),DT);y=types(K.get('condition immunities',imm),CO)
        for a,w in(('dv',types(K.get('vulnerabilities',''),DT)),('dr',types(K.get('resistances',''),DT)),('di',z),('ci',y)):
            if w:d[a]=w
        rest=b[q:];sec='traits';buf={'traits':[]};lastx=None
        for l in rest:
            c=flat(l.t).upper()
            if l.caps and re.match('ACTIONSFORTYPE',c):
                sec='actions';g=buf.setdefault(sec,[]);z=Line();[setattr(z,a,getattr(l,a)) for a in Line.__slots__];z.t='Type '+c[-1]+'. Only for a malison of this type:';z.caps=False;g.append(z);continue
            if c in SEC:sec=SEC[c];buf.setdefault(sec,[]);continue
            if re.match(r'^(LAIRACTIONS|REGIONALEFFECTS)',c):sec=None;continue
            if l.caps and len(c)>3 and sec:break
            if not sec:continue
            buf[sec].append(l)
        for s,g in buf.items():
            for p in paras(g):
                r=runin(p)
                if r and not(d[s] and re.match(r'^(Hit|Miss|At Will|Failure|Success|Trigger)',r)):d[s].append([r,[p[len(r)+2:]]])
                elif d[s]:d[s][-1][1].append(p)
                elif s=='legendary':d[s].append(['Legendary Actions',[p]])
            d[s]=[dict(name=a,desc=html(c)) for a,c in d[s]]
        if not d['actions']:   # the word ACTIONS itself wasn't read
            z=next((k for k,a in enumerate(d['traits']) if re.search(r'(Weapon|Spell) Attack:|Attack Roll:',a['desc'])),None)
            if z is not None:d['actions']=d['traits'][z:];d['traits']=d['traits'][:z]
        if d['ac'] is None or d['hp'] is None:d['_bad']='stats'
        out.append(d)
    return out
def classfeatures(pages,first,last):
    """The features of one class: from the heading `first` up to the heading `last`."""
    o=[];on=False
    for h,b,l in sections(clean(pages)):
        if like(h,first):on=True;continue
        if on and like(h,last):break
        if not on:continue
        m=re.match(r'^LEVEL (\d+)\s*[:;.]\s*(.*)$',h,re.I)
        if m:o.append(dict(name=title(m[2]),level=int(m[1]),_b=list(b)))
        elif o:o[-1]['_b']+=[l]+b
    return [dict(name=f['name'],level=f['level'],desc=html(paras(f['_b']))) for f in o]
# ---------- feats
FN=re.compile(r'^(Origin|General|Epic Boon|Fighting Style|Dragonmark)\s+Feat\b(.*)$')
def feat(name,cat,d,pre,lv,pg):
    asi=re.search(r'Increase (?:your |one ability score |an ability score )?.*?by 1',' '.join(d))
    return dict(name=name,cat=cat,desc=html(d),level=lv,prereq=pre,repeat=bool(re.search('Repeatable',' '.join(d))),adv=[],uses=None,act=[],fx=[],_pg=pg)
def feats_new(pages):
    ls=clean(pages);o=[];se=sections(ls)
    for h,b,l in se:
        if not b:continue
        m=FN.match(b[0].t)
        if not m:continue
        n=1;r=m[2]
        while r.count('(')>r.count(')') and n<4:r=glue(r,b[n].t);n+=1
        x=re.search(r'Prerequisites?:\s*(.*?)\)?$',r);pre=fix(x[1]) if x else '';y=re.search(r'Level (\d+)\+?',pre);cat={'Origin':'origin','General':'general','Epic Boon':'epicBoon','Fighting Style':'fightingStyle','Dragonmark':'origin'}[m[1]]
        o.append(feat(title(h),cat,paras(b[n:]),re.sub(r'Level \d+\+?,?\s*','',pre).strip(' ,'),int(y[1]) if y else 1,l.pg))
    return o
def feats_old(pages,names):
    o=[]
    for h,b,l in sections(clean(pages)):
        n=pick(h,names)
        if not n or len(b)<2 or any(x['name']==n for x in o):continue
        d=paras(b);pre=''
        m=re.match(r'^Prerequisites?:\s*(.*)$',d[0])
        if m:
            x=re.match(r'^(.{3,70}?)(?: (?=You |When |Your |Thanks |Through |Whenever |Having |If ))(.*)$',m[1]);pre=x[1] if x else m[1];d=([x[2]] if x else [])+d[1:]
        o.append(feat(n,'general',d,pre,4,l.pg))
    return o
# ---------- subclasses: {name: class}
LV=re.compile(r'^(?:\d+)(?:st|nd|rd|th)-level .* feature$',re.I)
def level(b):
    t=''
    for x in b[:6]:t=glue(t,x.t) if t else x.t
    t=re.sub(r'\b[lI|]st\b','1st',t);t=re.sub(r'\b[lI|1][lI|1]th\b','11th',t);t=re.sub(r'\b[lI|](\d)th\b',r'1\1th',t);t=re.sub(r'\b[oO]th\b','6th',t)
    m=re.match(r'^(\d+)(?:st|nd|rd|th)-level [\w\' ,]+? feature',t,re.I)
    if m:return int(m[1])
    m=re.search(r'\b(\d+)(?:st|nd|rd|th)[ -]?level\b',t);return int(m[1]) if m else None
def pick(h,names):return next((n for n in names if flat(h)==flat(n)),None) or next((n for n in names if like(h,n)),None)
def subclasses(pages,names,new,ends=(),split={}):
    o=[];cur=None;f=None
    for h,b,l in sections(clean(pages)):
        if re.search(r'\bSUBCLASS$',h) or (l.y>1150 and l.h<=16 and not b):continue
        T=re.sub(r'^(CLERIC|PALADIN)\s*:\s*','',re.sub(r'\s*\((\w+)\)\s*$','',h));n=pick(T,names)
        z=split.get(title(h))
        if z and not any(x['name']==z for x in o):cur=dict(name=z,cls=names[z],_d=[],_f=[],_pg=l.pg);o.append(cur);f=None
        if n:
            if cur and cur['name']==n:
                if f is None:cur['_d']+=b
                continue
            if any(x['name']==n for x in o):
                # a caption of the same name on a picture: keep reading the one we are in
                if sum(len(x.t) for x in b)<200:continue
            if sum(len(x.t) for x in b)<60:
                cur0=cur
            cur=dict(name=n,cls=names[n],_d=list(b),_f=[],_pg=l.pg);f=None;o=[x for x in o if x['name']!=n or x['_f']];o.append(cur);continue
        if cur is None:continue
        if any(like(h,e) for e in ends) or re.match(r'^(CHAPTER|PART|APPENDIX) [\dA-F]\b|^HIS CHAPTER',h) or l.pg-cur.get('_l',l.pg)>3 or l.pg-cur['_pg']>8 or b and re.match(r'^(\d\w\w-level|\w+) (abjuration|conjuration|divination|enchantment|evocation|illusion|necromancy|transmutation)\b|^(Abj|Conj|Div|Ench|Evoc|Ill|Necr|Trans)\w+ cantrip',b[0].t):cur=None;continue
        cur['_l']=l.pg
        m=re.match(r'^LEVEL (\d+)\s*[:;.]\s*(.*)$',h,re.I)
        if new and (m and m[1]=='1' or re.search(r'(SPELL LIST|^CORE .* TRAITS|CLASS FEATURES|SPELLS \()',h)):cur=None;continue
        if new and m:f=dict(name=title(m[2]),level=int(m[1]),_b=list(b));cur['_f'].append(f);continue
        lv=None if new else level(b)
        if lv and not re.search(r'SPELLS$',h) or (lv and b and LV.match(b[0].t)):
            if b and LV.match(b[0].t):b=b[1:]
            f=dict(name=title(h),level=lv,_b=list(b));cur['_f'].append(f);continue
        if re.search(r'(FEATURES|SUBCLASS)$',h):continue
        if f and f['level']>=14 and not re.search(r'MANEUVERS|OPTIONS|SURGE|RUNES?\b|DISCIPLINES|SPELLS|EFFECTS|ATONEMENT|INFUSIONS|ACTIONS|TRAITS|STR DEX',h):f=None;cur=None;continue
        (f['_b'] if f else cur['_d']).extend([l]+b)
    r=[]
    for s in o:
        s.pop('_l',None)
        if not s['_f']:continue
        s['desc']=html(paras(s.pop('_d')));s['features']=[dict(name=x['name'],level=x['level'],desc=html(paras(x['_b']))) for x in sorted(s.pop('_f'),key=lambda x:x['level'])];r.append(s)
    return r
# ---------- species and backgrounds
def species(pages,names,ends=()):
    o=[];cur=None
    for h,b,l in sections(clean(pages)):
        n=pick(re.sub(r' TRAITS$','',re.sub(r'^DRAGONBORN VARIANT:\s*','',re.sub(r' RACIAL TRAITS$',' TRAITS',h.replace('ORa','ORC').replace('ORG TR','ORC TR').replace('TrA','TRA'))),flags=re.I),names)
        if n:
            tr=like(h,n+' Traits') or 'TRAITS' in h.upper() or any(re.match(r'^(Creature Type|Ability Score Increase|Size)\b',x.t) for x in b)
            if cur and cur['name']==n:
                if tr:cur['_t']=list(b);cur['_on']=1
                else:cur['_d']+=b
                continue
            if any(x['name']==n and x.get('_t') for x in o):cur=None;continue
            o=[x for x in o if x['name']!=n];cur=dict(name=n,_d=[] if tr else list(b),_t=list(b) if tr else [],_on=tr,_pg=l.pg);o.append(cur);continue
        if cur is None:continue
        if any(like(h,e) for e in ends) or l.pg-cur['_pg']>4 or cur['_on'] and (l.h>=26 or re.match(r'^(CHAPTER|APPENDIX|HALF-|TIEFLING|FEATS|MONSTROUS|HEIGHT AND|RANDOM HEIGHT|CHARACTER OPTIONS|BACKGROUNDS|LIFE AT)|.*\b(IN THE|ON THE|IN XHORHAS|NAMES)\b',h,re.I)):cur=None;continue
        if re.search(r'TRAITS$',h) and not cur['_on']:cur['_t']=list(b);cur['_on']=1;continue
        (cur['_t'] if cur['_on'] else cur['_d']).extend([l]+b)
    r=[]
    for s in o:
        if not s['_t']:continue
        t=paras(s['_t']);x=' '.join(t);d=paras(s['_d']);z=re.search(r'Size[:.]*\s*(.{0,160})',x);z=z[1].lower() if z else '';sz=[k for k,w in(('sm','small'),('med','medium')) if w in z] or ['med'];w=re.search(r'(?:walking )?speed (?:is |of )?(\d+)|Speed[:.]*\s*(?:Your[^.]*?)?(\d+)',x,re.I);dv=re.search(r'darkvision.{0,200}?(\d+) feet|see in dim light within (\d+)',x,re.I|re.S)
        r.append(dict(name=s['name'],desc=html(d[:4])+'<h3>'+esc(s['name'])+' Traits</h3>'+html(t),size=sz,speed={'walk':int(next(g for g in w.groups() if g)) if w else 30},darkvision=int(next(g for g in dv.groups() if g)) if dv else 0,_pg=s['_pg']))
    return r
def backgrounds(pages,new):
    o=[];cur=None
    for h,b,l in sections(clean(pages)):
        k=next((i for i,x in enumerate(b) if re.match(r'^(Ability Scores?\s*:)' if new else r'^Skill Proficienc(y|ies)\s*:',x.t)),None)
        if k is not None and k<60:cur=dict(name=title(h),_b=list(b),_pg=l.pg,_h=l.h,_x=0);o.append(cur);continue
        if cur is None:continue
        if new or l.h>cur['_h']+6 or cur['_x']>14:cur=None;continue
        cur['_x']+=1;cur['_b']+=[l]+b
    r=[]
    for s in o:
        d=paras(s['_b']);t=' '.join(d);m=re.search(r'Ability Scores?:\s*(.*?)(?=Feat:|Skill)',t);ab=[a for a,w in zip(AB,('strength','dexterity','constitution','intelligence','wisdom','charisma')) if m and w in m[1].lower()] or AB
        m=re.search(r'Skill Proficienc(?:y|ies):\s*(.*?)(?=Tool|Languages?|Equipment|$)',t);sk=[v for k,v in SK.items() if m and k in flat(m[1])];ch=bool(m and re.search(r'choose|choice|either|one from|two from',m[1],re.I));m=re.search(r'\bFeat:\s*(.*?)(?=Skill Prof|\(see)',t)
        t2=[];[t2.extend(re.sub(r'\s+(?=(?:Feat|Skill Proficienc(?:y|ies)|Tool Proficienc(?:y|ies)|Languages?|Equipment):)','\n',p).split('\n')) for p in d]
        r.append(dict(name=s['name'],desc=''.join(re.sub(r'<p>((?:Ability Scores?|Feat|Skill Proficienc(?:y|ies)|Tool Proficienc(?:y|ies)|Languages?|Equipment):)',r'<p><strong>\1</strong>',html([p])) for p in t2),abilities=ab,feat=fix(m[1]).strip() if m else None,skills=[] if ch else sk,_choose=sk if ch else [],tools=[],equip=[],_pg=s['_pg']))
    return r
