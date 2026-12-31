"""Builds the private rulebook files from page readings.   python3 tools/shelf.py <readings folder> <output folder outside the project>
The books belong to one person. Never put the output in public/ or anywhere else that is served: tools/shelf-put.mjs sends it to the private store, and api/shelf.js gives it to that person only."""
import sys,json,os,hashlib,glob,re
sys.path.insert(0,os.path.dirname(__file__))
from shelf_text import *;from shelf_spells import spells,lists,table;from shelf_more import *
SRC,OUT=sys.argv[1],sys.argv[2];ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
assert not os.path.abspath(OUT).startswith(ROOT+os.sep),'Keep the output outside the project folder.'
def names(s):return {n:c for part in s.strip().split('\n') for c,l in [part.strip().split(': ')] for n in l.split('|')}
CLASS='Artificer|Barbarian|Bard|Cleric|Druid|Fighter|Monk|Paladin|Ranger|Rogue|Sorcerer|Warlock|Wizard'.split('|')
B={
'phb24':dict(name="Player's Handbook (2024)",new=1,do='spells feats backgrounds subclasses species',sub=names('''barbarian: Path of the Berserker|Path of the Wild Heart|Path of the World Tree|Path of the Zealot
bard: College of Dance|College of Glamour|College of Lore|College of Valor
cleric: Life Domain|Light Domain|Trickery Domain|War Domain
druid: Circle of the Land|Circle of the Moon|Circle of the Sea|Circle of the Stars
fighter: Battle Master|Champion|Eldritch Knight|Psi Warrior
monk: Warrior of Mercy|Warrior of Shadow|Warrior of the Elements|Warrior of the Open Hand
paladin: Oath of Devotion|Oath of Glory|Oath of the Ancients|Oath of Vengeance
ranger: Beast Master|Fey Wanderer|Gloom Stalker|Hunter
rogue: Arcane Trickster|Assassin|Soulknife|Thief
sorcerer: Aberrant Sorcery|Clockwork Sorcery|Draconic Sorcery|Wild Magic Sorcery
warlock: Archfey Patron|Celestial Patron|Fiend Patron|Great Old One Patron
wizard: Abjurer|Diviner|Evoker|Illusionist'''),sp='Aasimar|Dragonborn|Dwarf|Elf|Gnome|Goliath|Halfling|Human|Orc|Tiefling',spend=['Feats','Feat Descriptions'],ends=['Character Origins','Background Descriptions','Acolyte']),
'dmg24':dict(name="Dungeon Master's Guide (2024)",new=1,do='items'),
'mm24':dict(name='Monster Manual (2024)',new=1,do='creatures'),
'hof':dict(name='Heroes of Faerûn',new=1,do='spells feats backgrounds subclasses items creatures',sub=names('''bard: College of the Moon
cleric: Knowledge Domain
fighter: Banneret
paladin: Oath of the Noble Genies
ranger: Winter Walker
rogue: Scion of the Three
sorcerer: Spellfire Sorcery
wizard: Bladesinger'''),ends=['Backgrounds']),
'efa':dict(name='Eberron: Forge of the Artificer',new=1,do='spells feats backgrounds subclasses species items creatures',sub=names('artificer: Alchemist|Armorer|Artillerist|Battle Smith|Cartographer'),sp='Changeling|Kalashtar|Khoravar|Shifter|Warforged',ends=['Backgrounds','Species','Dragonmarks','Homunculus Servant','New Backgrounds'],split={'Level 3: Battle Smith Spells':'Battle Smith'},spend=['Feats','Dragonmarks','Backgrounds','Dragonmark Feats']),
'phb14':dict(name="Player's Handbook (2014)",do='spells feats backgrounds subclasses species',sub=names('''barbarian: Path of the Berserker|Path of the Totem Warrior
bard: College of Lore|College of Valor
cleric: Knowledge Domain|Life Domain|Light Domain|Nature Domain|Tempest Domain|Trickery Domain|War Domain
druid: Circle of the Land|Circle of the Moon
fighter: Champion|Battle Master|Eldritch Knight
monk: Way of the Open Hand|Way of Shadow|Way of the Four Elements
paladin: Oath of Devotion|Oath of the Ancients|Oath of Vengeance
ranger: Hunter|Beast Master
rogue: Thief|Assassin|Arcane Trickster
sorcerer: Draconic Bloodline|Wild Magic
warlock: The Archfey|The Fiend|The Great Old One
wizard: School of Abjuration|School of Conjuration|School of Divination|School of Enchantment|School of Evocation|School of Illusion|School of Necromancy|School of Transmutation'''),sp='Dwarf|Elf|Halfling|Human|Dragonborn|Gnome|Half-Elf|Half-Orc|Tiefling',spend=['Classes','Barbarian'],ends=['Eldritch Invocations','Pact Boon','Personality and Background','Your Pact Boon','Multiclassing'],feat='Alert|Athlete|Actor|Charger|Crossbow Expert|Defensive Duelist|Dual Wielder|Dungeon Delver|Durable|Elemental Adept|Grappler|Great Weapon Master|Healer|Heavily Armored|Heavy Armor Master|Inspiring Leader|Keen Mind|Lightly Armored|Linguist|Lucky|Mage Slayer|Magic Initiate|Martial Adept|Medium Armor Master|Mobile|Moderately Armored|Mounted Combatant|Observant|Polearm Master|Resilient|Ritual Caster|Savage Attacker|Sentinel|Sharpshooter|Shield Master|Skilled|Skulker|Spell Sniper|Tavern Brawler|Tough|War Caster|Weapon Master'),
'dmg14':dict(name="Dungeon Master's Guide (2014)",do='items subclasses',sub=names('cleric: Death Domain\npaladin: Oathbreaker'),ends=['Dungeons','Any D&D Adventures Revolve','Adventure Environments']),
'mm14':dict(name='Monster Manual (2014)',do='creatures'),
'xge':dict(name="Xanathar's Guide to Everything",do='spells feats subclasses items',sub=names('''barbarian: Path of the Ancestral Guardian|Path of the Storm Herald|Path of the Zealot
bard: College of Glamour|College of Swords|College of Whispers
cleric: Forge Domain|Grave Domain
druid: Circle of Dreams|Circle of the Shepherd
fighter: Arcane Archer|Cavalier|Samurai
monk: Way of the Drunken Master|Way of the Kensei|Way of the Sun Soul
paladin: Oath of Conquest|Oath of Redemption
ranger: Gloom Stalker|Horizon Walker|Monster Slayer
rogue: Inquisitive|Mastermind|Scout|Swashbuckler
sorcerer: Divine Soul|Shadow Magic|Storm Sorcery
warlock: The Celestial|The Hexblade
wizard: War Magic'''),ends=['This Is Your Life','Eldritch Invocations','Learning Beast Shapes'],feat='Bountiful Luck|Dragon Fear|Dragon Hide|Drow High Magic|Dwarven Fortitude|Elven Accuracy|Fade Away|Fey Teleportation|Flames of Phlegethos|Infernal Constitution|Orcish Fury|Prodigy|Second Chance|Squat Nimbleness|Wood Elf Magic'),
'tce':dict(name="Tasha's Cauldron of Everything",do='spells feats subclasses items',sub=names('''artificer: Alchemist|Armorer|Artillerist|Battle Smith
barbarian: Path of the Beast|Path of Wild Magic
bard: College of Creation|College of Eloquence
cleric: Order Domain|Peace Domain|Twilight Domain
druid: Circle of Spores|Circle of Stars|Circle of Wildfire
fighter: Psi Warrior|Rune Knight
monk: Way of Mercy|Way of the Astral Self
paladin: Oath of Glory|Oath of the Watchers
ranger: Fey Wanderer|Swarmkeeper
rogue: Phantom|Soulknife
sorcerer: Aberrant Mind|Clockwork Soul
warlock: The Fathomless|The Genie
wizard: Bladesinging|Order of Scribes'''),ends=['Feats','Artificer Infusions','Beast Master Companions'],split={'Gathered Swarm':'Swarmkeeper'},feat='Artificer Initiate|Chef|Crusher|Eldritch Adept|Fey Touched|Fighting Initiate|Gunner|Metamagic Adept|Piercer|Poisoner|Shadow Touched|Skill Expert|Slasher|Telekinetic|Telepathic'),
'scag':dict(name="Sword Coast Adventurer's Guide",do='spells backgrounds subclasses items',sub=names('''barbarian: Path of the Battlerager
cleric: Arcana Domain
fighter: Purple Dragon Knight
monk: Way of the Long Death|Way of the Sun Soul
paladin: Oath of the Crown
rogue: Mastermind|Swashbuckler
sorcerer: Storm Sorcery
warlock: The Undying
wizard: Bladesinging'''),ends=['Backgrounds','Totem Spirit','Elk','Tiger']),
'egw':dict(name="Explorer's Guide to Wildemount",do='spells backgrounds subclasses items creatures species',sub=names('fighter: Echo Knight\nwizard: Chronurgy Magic|Graviturgy Magic'),sp='Pallid Elf|Lotusden Halfling|Draconblood|Ravenite|Sea Elf|Tortle|Aarakocra|Firbolg|Kenku|Tabaxi|Goliath|Bugbear|Goblin|Hobgoblin|Orc'),
'mpmm':dict(name='Monsters of the Multiverse',do='creatures species',sp='Aarakocra|Aasimar|Bugbear|Centaur|Changeling|Deep Gnome|Duergar|Eladrin|Fairy|Firbolg|Air Genasi|Earth Genasi|Fire Genasi|Water Genasi|Githyanki|Githzerai|Goblin|Goliath|Harengon|Hobgoblin|Kenku|Kobold|Lizardfolk|Minotaur|Orc|Satyr|Sea Elf|Shadar-Kai|Shifter|Tabaxi|Tortle|Triton|Yuan-Ti'),
'mtf':dict(name="Mordenkainen's Tome of Foes",do='creatures'),
'vgm':dict(name="Volo's Guide to Monsters",do='creatures species',sp='Aasimar|Firbolg|Goliath|Kenku|Lizardfolk|Tabaxi|Triton|Bugbear|Goblin|Hobgoblin|Kobold|Orc|Yuan-Ti Pureblood'),
'scc':dict(name='Strixhaven: A Curriculum of Chaos',do='spells feats backgrounds items creatures species',sp='Owlin',feat='Strixhaven Initiate|Strixhaven Mascot'),
}
J=lambda f:json.load(open(f'{ROOT}/public/rules/{f}.json'));O=J('origins');CORE=dict(spells=J('spells')['spells'],items=J('items')['items'],creatures=J('creatures')['creatures'],subclasses=J('classes')['subclasses'],species=O['species'],backgrounds=O['backgrounds'],feats=O['feats'])
slug=lambda s:re.sub('^-|-$','',re.sub('[^a-z0-9]+','-',s.lower().replace("'",'').replace('û','u').replace('é','e')))
key=lambda s:re.sub(r'^(melfs|tashas|tensers|bigbys|mordenkainens|otilukes|leomunds|drawmijs|evards|rarys|nystuls|ottos|aganazzars)','',flat(s))
LET1=dict(classes='l',spells='s',items='i',creatures='c',features='f',feats='t',subclasses='u',species='p',backgrounds='b')
def eid(t,code,*n):return 'x'+LET1[t]+'z9'+hashlib.sha1('/'.join([t,code,*map(str,n)]).encode()).hexdigest()[:12]
# read by eye from the pages, where the reader missed a number or letter
EYE={('mm14','Deer'):dict(abilities=dict(zip(AB,(11,16,11,2,14,5)))),('mpmm','Water Elemental Myrmidon'):dict(abilities=dict(zip(AB,(18,14,15,8,10,10)))),('mtf','Molydeus'):dict(abilities=dict(zip(AB,(28,22,25,21,24,24)))),('vgm','Froghemoth'):dict(abilities=dict(zip(AB,(23,13,20,2,12,5)))),('mm24','Aberrant Cultist'):dict(abilities=dict(zip(AB,(10,19,12,16,18,15)))),('mm24','Ackalwere'):dict(name='Jackalwere',abilities=dict(zip(AB,(11,15,12,13,11,10)))),('mm24','Beholder Zombie'):dict(abilities=dict(zip(AB,(14,8,16,3,8,5))),saves=dict(wis=2)),('mm24','Weasel'):dict(abilities=dict(zip(AB,(3,16,8,2,12,3))),saves={})}
OLD='<p><em>From the 2014 rules.</em></p>'
def main():
    books={c:book(SRC,c) for c in B if len(os.listdir(f'{SRC}/{c}'))>100};out={t:[] for t in(*LET1,)};rep=[];src=[];cls={}
    raw={c:[(int(f[-9:-5]),json.load(open(f))['lines']) for f in sorted(glob.glob(f'{SRC}/{c}/*.json'))] for c in('xge','tce','phb14') if c in books}
    for c,ls in raw.items():
        rg={'xge':(147,151),'tce':(105,107),'phb14':(207,212)}[c]
        for k,v in lists([r for r in ls if rg[0]<=r[0]<=rg[1]]).items():cls.setdefault(k,set()).update(v)
    if 'tce' in raw:cls.update(table([r for r in raw['tce'] if 104<=r[0]<=108]))
    for s in CORE['spells']:cls.setdefault(flat(s['name']),set()).update(s['classes'])
    for c,p in books.items():
        b=B[c];new=bool(b.get('new'));n={};do=b['do'].split();note='' if new else OLD
        def add(t,l,own=True):
            seen=set();k=0
            for e in l:
                f=flat(e['name'])
                if not f or f in seen:continue
                seen.add(f)
                if c in('phb24','dmg24','mm24') and any(key(x['name'])==key(e['name']) for x in CORE.get(t,[])):continue
                e['id']=eid(t,c,e.get('of',''),e['name']);e['slug']=e.get('slug') or slug(e['name']);
                if t in('feats','features'):e['book']=c
                else:e['src']=c
                pg=e.pop('_pg',None);e.pop('_sub',None);bad=e.pop('_bad',None);e.pop('_t',None)
                if bad:rep.append([c,t,e['name'],pg,bad]);continue
                out[t].append(e);k+=1
            n[t]=n.get(t,0)+k
        if 'spells' in do:
            l=spells(p,c)
            for s in l:
                if not s['classes']:
                    x=cls.get(flat(s['name'])) or cls.get(key(s['name']));s['classes']=sorted(x) if x else ['wizard'] if c=='egw' else {'Branding Smite':['paladin'],'Borrowed Knowledge':['bard','cleric','warlock','wizard'],'Kinetic Jaunt':['artificer','bard','sorcerer','wizard'],'Silvery Barbs':['bard','sorcerer','wizard'],'Vortex Warp':['artificer','sorcerer','wizard'],'Wither and Bloom':['druid','sorcerer','wizard'],"Tasha's Caustic Brew":['artificer','sorcerer','wizard']}.get(s['name'],[])
                else:cls.setdefault(flat(s['name']),set()).update(s['classes'])
                if len(s['desc'])<60 or not s['range']:rep.append([c,'spells',s['name'],s['_pg'],'short'])
                if not s['classes']:rep.append([c,'spells',s['name'],s['_pg'],'no class'])
            add('spells',l)
        if 'feats' in do:
            l=feats_new(p) if new else feats_old(p,b['feat'].split('|'))
            for f in l:
                m=re.search(r'Increase your ([^.]*?) scores? by 1|Your ([^.]*?) scores? increases by 1',re.sub('<[^>]+>','',f['desc']))
                got=[a for a,w in zip(AB,('strength','dexterity','constitution','intelligence','wisdom','charisma')) if m and w in (m[1] or m[2]).lower()]
                if got or re.search('Increase one ability score of your choice by 1|one ability score of your choice by 1',f['desc']):f['adv']=[dict(id='a1',level=0,title='Ability Score Improvement',type='asi',points=1,cap=1,fixed={},locked=[a for a in AB if got and a not in got],feat=False,max=30 if f['cat']=='epicBoon' else 20)]
                f['desc']+=note
            if not new:rep+=[[c,'feats',x,None,'missing'] for x in b['feat'].split('|') if x not in {f['name'] for f in l}]
            add('feats',l)
        if 'backgrounds' in do:
            l=backgrounds(p,new)
            for x in l:x['desc']+=note
            x=l;add('backgrounds',l)
        if 'species' in do:
            l=species(p,b['sp'].split('|'),b.get('spend',()));rep+=[[c,'species',x,None,'missing'] for x in b['sp'].split('|') if x not in {f['name'] for f in l}]
            for x in l:x['desc']+=note;x['adv']=[dict(id='a1',level=0,title='',type='size',**{'from':x['size']})]
            add('species',l)
        if 'subclasses' in do:
            l=subclasses(p,b['sub'],new,list(b.get('ends',()))+CLASS,b.get('split',{}))
            if c=='efa':   # the Battle Smith's name is part of a picture, so its first features were read as the Artillerist's
                a,z=[next((s for s in l if s['name']==n),None) for n in('Artillerist','Battle Smith')]
                t=[f for f in a['features'] if f['name']=='Tools of the Trade'] if a and z else []
                if len(t)==2:a['features'].remove(t[1]);z['features'].insert(0,t[1])
                if z:
                    g=next(f for f in a['features'] if f['name']=='Fortified Position');k=g['desc'].find('<h4>Battle');z['desc']=re.sub('^<h4>.*?</h4>','',g['desc'][k:]) if k>0 else z['desc'];g['desc']=g['desc'][:k] if k>0 else g['desc']
            rep+=[[c,'subclasses',x,None,'missing'] for x in b['sub'] if x not in {f['name'] for f in l}]
            done={(x['cls'],flat(x['name'])) for x in out['subclasses'] if B[x['src']].get('new')==b.get('new')}
            l=[s for s in l if (s['cls'],flat(s['name'])) not in done]
            if c=='phb24':l=[s for s in l if not any(flat(x['name'])==flat(s['name']) for x in CORE['subclasses'])]
            for s in l:
                sl=slug(s['name'])+('' if new else '-2014') if any(x['slug']==slug(s['name']) for x in out['subclasses']+CORE['subclasses']) else slug(s['name']);s['slug']=sl;by={};fs=[]
                for f in s.pop('features'):
                    lv=max(3,f['level']);e=dict(name=f['name'],src='subclass',of=sl,level=lv,slug=sl+'-'+slug(f['name']),desc=f['desc'],uses=None,act=[],fx=[],adv=[]);fs.append(e);by.setdefault(lv,[]).append(eid('features',c,sl,f['name']))
                    if len(f['desc'])>9000 or len(f['desc'])<20:rep.append([c,'feature',s['name']+' / '+f['name'],s['_pg'],len(f['desc'])])
                if not 3<=len(fs)<=11:rep.append([c,'subclass',s['name'],s['_pg'],f'{len(fs)} features'])
                s['adv']=[dict(id=f'a{i+1}',level=lv,title='Subclass Features',type='grant',refs=r) for i,(lv,r) in enumerate(sorted(by.items()))]
                if s['name'] in('Eldritch Knight','Arcane Trickster'):s.update(caster='third',ability='int',spellList='wizard')
                if not new:s['desc']+='<p><em>From the 2014 rules: features it gave before level 3 start at level 3.</em></p>'
                z=set()
                for e in fs:
                    if e['name'] in z:continue
                    z.add(e['name']);e['id']=eid('features',c,sl,e['name']);e['book']=c;out['features'].append(e);n['features']=n.get('features',0)+1
            add('subclasses',l)
        if 'items' in do:add('items',items(p))
        if 'creatures' in do:
            l=creatures(p,new)
            for x in l:
                x.update(EYE.get((c,x['name']),{}))
                if x['cr'] is None:x['_bad']='no cr'
                if len(x['abilities'])<6 and '_bad' not in x:rep.append([c,'creatures',x['name'],x['_pg'],x.get('_t')])
                if not x['actions'] and '_bad' not in x:rep.append([c,'creatures',x['name'],x['_pg'],'no actions'])
            add('creatures',l)
        src.append(dict(code=c,name=b['name'],publisher='Wizards of the Coast',licence='private',url='',attribution='',counts={k:v for k,v in n.items() if v}))
        print(c,{k:v for k,v in n.items() if v})
    also=[]
    if 'efa' in books:
        fs=classfeatures(books['efa'],'Artificer Class Features','Artificer Spell List');by={}
        for f in fs:
            if f['name'] in('Artificer Subclass','Ability Score Improvement','Epic Boon'):continue
            e=dict(id=eid('features','efa','artificer',f['name']),slug=slug(f['name']),name=f['name'],src='class',of='artificer',level=f['level'],desc=f['desc'],uses=None,act=[],fx=[],adv=[],book='efa');out['features'].append(e);by.setdefault(f['level'],[]).append(e['id'])
        rep+=[['efa','class',x,None,'missing'] for x in('Spellcasting','Replicate Magic Item','Flash of Genius','Soul of Artifice') if x not in{f['name'] for f in fs}]
        A=[];ad=lambda lv,ty,ti,**k:A.append(dict(id=f'a{len(A)+1}',level=lv,type=ty,title=ti,**k));tr=lambda ti,fx,only,pick=[]:ad(1,'trait',ti,only=only,fixed=fx,pick=pick,mode='default')
        art=['tool:art:'+x for x in 'alchemist brewer calligrapher carpenter cartographer cobbler cook glassblower jeweler leatherworker mason painter potter smith weaver woodcarver'.split()];sk=['skills:'+x for x in('arc','his','inv','med','nat','prc','slt')]
        ad(1,'hp','')
        # the numbers in the Artificer Features table
        for ti,sg,v in(('Prepared Spells','max-prepared',{1:2,2:3,3:4,4:5,5:6,7:7,9:9,11:10,13:11,15:12,17:14,19:15}),('Cantrips','cantrips-known',{1:2,10:3,14:4}),('Plans Known','plans-known',{2:4,6:5,10:6,14:7,18:8}),('Magic Items','magic-items',{2:2,6:3,10:4,14:5,18:6})):ad(min(v),'scale',ti,slug=sg,kind='number',values={str(k):x for k,x in v.items()})
        tr('Saving Throw Proficiencies',['saves:con','saves:int'],'primary');tr('Skill Proficiencies',[],'primary',[dict(count=2,**{'from':sk})]);tr('Weapon Proficiencies',['weapon:sim'],'primary');tr('Tool Proficiencies',['tool:thief','tool:art:tinker'],'primary',[dict(count=1,**{'from':art})]);tr('Armor Training',['armor:lgt','armor:med','armor:shl'],'primary')
        tr('Tool Proficiencies',['tool:art:tinker'],'secondary');tr('Skill Proficiencies',[],'secondary',[dict(count=1,**{'from':sk})]);tr('Armor Training',['armor:lgt','armor:med','armor:shl'],'secondary')
        for lv,r in sorted(by.items()):ad(lv,'grant','Class Features',refs=r)
        ad(3,'subclass','Subclass')
        for lv in(4,8,12,16,19):ad(lv,'asi','Epic Boon' if lv==19 else 'Ability Score Improvement',points=2,cap=2,fixed={},locked=[],feat=True,max=20,**({'boon':True} if lv==19 else {}))
        A.sort(key=lambda a:a['level']);R={x['name']:x['id'] for x in CORE['items']}
        out['classes'].append(dict(id=eid('classes','efa','artificer'),slug='artificer',name='Artificer',desc='<p>Masters of invention who use ingenuity and magic to unlock extraordinary capabilities in objects.</p>',hd=8,primary=['int'],saves=['con','int'],armor=['lgt','med','shl'],weapons=['sim'],caster='half',ability='int',prepared='@scale.artificer.max-prepared',subLevel=3,equip=[dict(label='A',items=[dict(ref=R[x],qty=1,name=x) for x in('Studded Leather Armor','Dagger',"Thieves' Tools","Tinker's Tools","Dungeoneer's Pack") if x in R],gp=16),dict(label='B',items=[],gp=150)],multi=dict(abilities=[['int']],armor=['lgt','med','shl'],weapons=[],skills=1),adv=A,spells=[],src='efa'));src[[x['code'] for x in src].index('efa')]['counts']['classes']=1
        # its spell list, as [spell id, class] pairs for spells that are already on the site
        t=[re.sub(r'\s+(Abjuration|Conjuration|Divination|Enchantment|Evocation|Illusion|Necromancy|Transmutation)\b.*$','',l.t) for p in books['efa'][11:13] for l in p]+["Mordenkainen's Faithful Hound","Mordenkainen's Private Sanctum"];t={flat(x) for x in t}|{key(x) for x in t if "'s " in x}
        for s in CORE['spells']+[s for s in out['spells'] if B[s['src']].get('new')]:
            if (flat(s['name']) in t or key(s['name']) in t) and 'artificer' not in s['classes']:also.append([s['id'],'artificer'])
        print('artificer spells',len(also))
    # backgrounds: link the feat by name
    F={flat(f['name']):f['id'] for f in [*out['feats'],*O['feats']]}
    for b in out['backgrounds']:
        nm=b['feat'];m=re.match(r'(.*?)\s*\((\w+)\)',nm or '');f=F.get(flat(m[1] if m else nm or ''));adv=[dict(id='a1',level=0,type='asi',title='Background Ability Score Improvement',points=3,cap=2,fixed={},locked=[a for a in AB if a not in b['abilities']],feat=False,max=20)]
        ch=b.pop('_choose',[]);adv.append(dict(id='a2',level=0,type='trait',title='Background Proficiencies',fixed=['skills:'+s for s in b['skills']],pick=[dict(count=2,**{'from':['skills:'+s for s in ch]})] if len(ch)>=2 else [],mode='default'))
        if f:adv.append(dict(id='a3',level=0,type='grant',title='Background Feat',refs=[f]));b['feat']=f
        else:adv.append(dict(id='a3',level=0,type='choice',title='Background Feat',**{'from':[]},filter={'featCat':'origin'},count=1,replace=False));(nm and rep.append([b['src'],'backgrounds',b['name'],None,'feat '+nm]));b['feat']=None
        if m and f:b['featList']=m[2].lower()
        adv.append(dict(id='a4',level=0,type='trait',title='Choose Languages',fixed=['languages:common'],pick=[dict(count=2,**{'from':['languages:'+x for x in 'draconic dwarvish elvish giant gnomish goblin halfling orc sign'.split()]})],mode='default'));b['adv']=adv
    os.makedirs(OUT,exist_ok=True)
    W=lambda f,d:json.dump(d,open(f'{OUT}/{f}.json','w'),ensure_ascii=False,separators=(',',':'))
    W('sources',dict(sources=src));W('options',{**{k:out[k] for k in('classes','species','backgrounds','feats','subclasses','features')},'also':also});[W(k,{k:out[k]}) for k in('spells','items','creatures')];W('report',rep)
    print({k:len(v) for k,v in out.items()});print('to check:',len(rep))
main()
