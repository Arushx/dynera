// Dice skins and cases. Data only: the browser and the server both read this file. src/dice3d.js draws what `look` describes.
export const RARITY=[
  {id:"common",name:"Common",colour:"#a9b4c0",odds:.62},
  {id:"uncommon",name:"Uncommon",colour:"#6fbf73",odds:.24},
  {id:"rare",name:"Rare",colour:"#4f9be8",odds:.095},
  {id:"epic",name:"Epic",colour:"#b06cf0",odds:.035},
  {id:"legendary",name:"Legendary",colour:"#f0a63a",odds:.0085},
  {id:"secret",name:"Secret",colour:"#ff5a4d",odds:.0015}];
// How well kept a die is. 1 is perfect.
export const SHINE=[{name:"Flawless",min:.9},{name:"Polished",min:.7},{name:"Worn",min:.4},{name:"Weathered",min:.2},{name:"Ruined",min:0}];
export const shineName=s=>(SHINE.find(x=>(+s||0)>=x.min)||SHINE[4]).name;

// look: fx = pattern, a b c d = its colours, edge = colour of the bevels, ink = [number, outline, metal 0-1, glow 0-1],
// rough/metal/coat/env = surface, knock = [pitch, ring] of the landing sound, trail = light trail, land = landing effect, roll = a whole custom throw.
const S=(id,name,rarity,line,look)=>({id,name,rarity,line,look});
const LIGHT=["#fff3d2","#1a0f04",.15,0],DARK=["#1b1420","#fff8ea",0,0],GOLD=["#ffd36a","#1c1004",.85,.12];
export const SKINS=[
  S("standard","Table Set","common","The dice every table starts with.",{fx:"plain",a:"",ink:LIGHT,rough:.34,metal:.05,coat:.45,env:.24,knock:[1,0]}),

  S("kelp","Kelp Resin","common","Harbour green, and it only smells a little.",{fx:"plain",a:"#0d5a3c",ink:LIGHT,rough:.16,metal:0,coat:1,env:.4,knock:[1,0]}),
  S("harpoon-iron","Harpoon Iron","common","Plain, heavy and made to come back up.",{fx:"plain",a:"#2f353d",ink:LIGHT,rough:.46,metal:.55,coat:.1,env:.6,knock:[.8,.12]}),
  S("saltwren","Saltwren White","common","Named for the dependable lineship. Nobody writes songs about it.",{fx:"plain",a:"#d9d3c4",ink:DARK,rough:.85,metal:0,coat:0,env:.3,knock:[1.05,0]}),
  S("lantern-orange","Lantern Orange","common","Tie it to a post in the Lantern District and find your way home.",{fx:"resin",a:"#b8440c",b:"#ff9a2e",ink:LIGHT,rough:.2,metal:0,coat:.9,env:.35,knock:[1.1,0]}),
  S("tatsudan-silk","Tatsudan Silk","common","The colour nobles buy so that nobody mistakes them for anyone else.",{fx:"silk",a:"#8a1230",b:"#d23a56",ink:LIGHT,rough:.5,metal:.1,coat:.1,env:.4,knock:[.9,0]}),

  S("barge-coal","Barge Coal","common","Fresh off a barge on the Frohnheim. It gets on everything.",{fx:"coal",a:"#17181b",b:"#6d7480",ink:LIGHT,rough:.4,metal:.1,coat:.5,env:.6,knock:[.9,0]}),
  S("foundry-brick","Foundry Brick","common","Warm to the touch, even on the table.",{fx:"plain",a:"#84402b",ink:LIGHT,rough:.9,metal:0,coat:0,env:.25,knock:[.75,0]}),

  S("whalebone","Whalebone","uncommon","Cut in Nip, polished by worried thumbs.",{fx:"bone",a:"#e2d3b0",b:"#a98d5e",c:"#6d5330",ink:["#2a1708","#fbf0d6",0,0],rough:.5,metal:0,coat:.35,env:.35,knock:[1.35,.05]}),
  S("two-tides","Two Tides","uncommon","One half pulls out while the other comes in.",{fx:"swirl",a:"#0a2c55",b:"#12868c",ink:LIGHT,rough:.2,metal:.05,coat:.9,env:.4,knock:[1,0]}),
  S("blizzard","Blizzard over Sertoq","uncommon","The reason nobody has left town.",{fx:"speckle",a:"#2c4a68",b:"#f2f8ff",c:"#8fb8d8",ink:LIGHT,rough:.35,metal:0,coat:.7,env:.35,knock:[1.05,0]}),
  S("tide-pearl","Pearl of the Tides","uncommon","Hold it to your ear. Somebody in there is answering.",{fx:"pearl",a:"#e9e2ea",b:"#b9dce8",c:"#f1bfd3",ink:["#2b1c46","#ffffff",0,0],rough:.18,metal:.1,coat:1,env:.5,knock:[1.25,.12]}),
  S("popping-candy","Popping Candy Tea","uncommon","Nullbor's personal blend. It is still going off.",{fx:"confetti",a:"#3a1d5c",b:"#ff5fa8",c:"#5cf0e0",d:"#ffd84a",ink:LIGHT,rough:.2,metal:0,coat:1,env:.35,knock:[1.45,0]}),

  S("rail-rust","Rail Spur Rust","uncommon","Every crown mine has a line to the capital. This is what is left of one.",{fx:"rust",a:"#4d5a66",b:"#a8481a",c:"#5c2410",ink:LIGHT,rough:.6,metal:.5,coat:0,env:.6,knock:[.8,.3]}),
  S("twelfth-charter","The Twelfth Charter","uncommon","The Ehrings held eleven of the twelve. Somebody mislaid this one.",{fx:"charter",a:"#e3d2a6",b:"#4b3520",c:"#9c1c22",ink:["#2a1408","#fff6dc",0,0],rough:.75,metal:0,coat:.05,env:.3,knock:[1.2,0]}),

  S("drowned-marble","Drowned Marble","rare","From a floor in Lethe, if the seller can be believed.",{fx:"marble",a:"#153b3c",b:"#d9e6dc",c:"#c9a45a",edge:"#c9a45a",ink:LIGHT,rough:.12,metal:0,coat:1,env:.45,knock:[.75,.1]}),
  S("karlisa-bough","Karlisa Bough","rare","A fallen branch from the northern woods. The tree was asked first.",{fx:"wood",a:"#7a4520",b:"#3a1c0a",c:"#4f8f3a",ink:GOLD,rough:.5,metal:0,coat:.4,env:.3,knock:[.6,.03]}),
  S("silver-prince","The Silver Prince","rare","Brilliance without warmth, duty without softness.",{fx:"metal",a:"#b9c3d0",b:"#6f7c8d",edge:"#f4f8ff",ink:["#ffffff","#0a0f1c",0,.08],rough:.24,metal:1,coat:.2,env:1.1,knock:[1.7,.6]}),
  S("frozen-lake","Frozen Lake","rare","Something under the ice is patient.",{fx:"ice",a:"#2f7396",b:"#e9fbff",c:"#0a2b44",ink:["#ffffff","#062238",0,.1],rough:.38,metal:0,coat:.6,env:.5,knock:[1.9,.25]}),
  S("calligraphers-error","The Calligrapher's Error","rare","A shipping lane to a place where nobody ever lived, drawn in gold.",{fx:"chart",a:"#10233f",b:"#e8b64c",edge:"#e8b64c",ink:["#fff0c0","#0a1428",.2,.12],rough:.4,metal:.05,coat:.5,env:.6,knock:[1.1,.15]}),
  S("window-callum","Window: Callum","rare","Red glass for the song on his shoulder.",{fx:"window",a:"#c71f30",b:"#ff8a5a",c:"#5a1f52",edge:"#17120f",ink:LIGHT,rough:.12,metal:0,coat:1,env:.4,knock:[1.8,.35]}),
  S("window-nullbor","Window: Nullbor","rare","Cold glass for the old core under the white plating.",{fx:"window",a:"#1f86b0",b:"#a8ecff",c:"#28507c",edge:"#17120f",ink:LIGHT,rough:.12,metal:0,coat:1,env:.4,knock:[1.8,.35]}),
  S("window-gariel","Window: Gariel","rare","Gold glass for an heir, with his own storm behind it.",{fx:"window",a:"#d88a10",b:"#ffd76a",c:"#7a3410",edge:"#17120f",ink:LIGHT,rough:.12,metal:0,coat:1,env:.4,knock:[1.8,.35]}),
  S("window-ivan","Window: Ivan","rare","Pale glass, cold as eating snow, with a burn on the way down.",{fx:"window",a:"#6d93bd",b:"#e6f2ff",c:"#3c4f7c",edge:"#17120f",ink:LIGHT,rough:.12,metal:0,coat:1,env:.4,knock:[1.8,.35]}),
  S("window-theren","Window: Theren","rare","Forest glass. The owl in the corner moves when you look away.",{fx:"window",a:"#15854a",b:"#9fe86a",c:"#0e4a5c",edge:"#17120f",ink:LIGHT,rough:.12,metal:0,coat:1,env:.4,knock:[1.8,.35]}),

  S("palace-glass","Nachtenburg Palace Glass","rare","Lit from outside by nine fires. Nobody inside will say who is awake.",{fx:"window",a:"#b5400f",b:"#ffc25a",c:"#27365e",edge:"#17120f",ink:LIGHT,rough:.12,metal:0,coat:1,env:.4,knock:[1.8,.35]}),
  S("resonance-conductor","Resonance Conductor","rare","Tuned by hand, on a rooftop, in the dark, by someone who hates theories.",{fx:"coil",a:"#c4713a",b:"#5e2a14",c:"#3f9c86",edge:"#e0a070",ink:["#fff6e6","#200d06",0,.08],rough:.28,metal:.95,coat:.2,env:1,knock:[1.9,.8]}),
  S("iron-lord","Iron-Lord's Plate","rare","Some families inherit a crown. This one held the mortgage.",{fx:"plate",a:"#626b78",b:"#2b3038",c:"#d9a548",edge:"#d9a548",ink:["#ffe2a0","#0d0f13",.2,.1],rough:.42,metal:.85,coat:.1,env:.9,knock:[.7,.5]}),
  S("quiet-ledger","The Quiet Ledger","rare","The Stille Kanzlei wrote this roll down years ago.",{fx:"leather",a:"#1d3b30",b:"#0d1f19",c:"#d8ab52",edge:"#d8ab52",ink:["#fff0c4","#081510",.1,.08],rough:.6,metal:0,coat:.25,env:.5,knock:[.65,0]}),

  S("squid-ink","Black Squid Ink","epic","It has not dried since it was written on the wall.",{fx:"ink",a:"#d9ecef",b:"#05070d",c:"#1d6d84",ink:["#ffffff","#05070d",0,.15],rough:.08,metal:0,coat:1,env:.5,knock:[.7,.05],trail:"#2b8fae"}),
  S("salt-throne","Splintered Throne of Salt","epic","Something dragged Gariel back to it. A splinter came home with him.",{fx:"salt",a:"#e8c9c4",b:"#ffffff",c:"#e2607a",ink:["#3a0c1c","#fff6f2",0,0],rough:.3,metal:0,coat:.6,env:.55,knock:[2.1,.4],trail:"#ffc9cf"}),
  S("aurora-heights","Aurora Heights","epic","Where the sky is brightest and no compass will tell you the truth.",{fx:"aurora",a:"#061229",b:"#35f0a0",c:"#8a5cff",ink:["#ffffff","#04101f",0,.2],rough:.08,metal:0,coat:1,env:.4,knock:[1.5,.3],trail:"#56f5b8"}),
  S("red-horizon","Red on the Horizon","epic","It is coming in from the north, over the water.",{fx:"storm",a:"#1b0508",b:"#d41f1a",c:"#ffb48a",ink:["#fff1e0","#1a0305",0,.2],rough:.12,metal:0,coat:1,env:.35,knock:[.65,.15],trail:"#ff4a30"}),
  S("memory-crystal","Memory Crystal","epic","One small memory, still playing. Do not break it to look.",{fx:"crystal",a:"#23104f",b:"#7ad8ff",c:"#ff8be8",ink:["#ffffff","#160a38",0,.2],rough:.05,metal:0,coat:1,env:.7,knock:[2.2,.7],trail:"#a9b8ff"}),
  S("purple-undeath","The Purple Undeath","epic","Where the mist settles, things get up again.",{fx:"mist",a:"#12041f",b:"#8f2be0",c:"#d9a0ff",ink:["#f6e8ff","#14041f",0,.25],rough:.2,metal:0,coat:.8,env:.3,knock:[.6,.2],trail:"#a84dff"}),

  S("crown-pour","Crown Mine Pour","epic","Still moving. Do not set it down on anything you like.",{fx:"molten",a:"#17110f",b:"#ff4a0c",c:"#ffd070",ink:["#fff3dc","#160805",0,.25],rough:.7,metal:.1,coat:.15,env:.4,knock:[.55,.1],trail:"#ff6a1e"}),
  S("emote-battery","Emote-Battery","epic","Distilled devotion. An empire once ran on this. Please do not shake it.",{fx:"battery",a:"#0c1428",b:"#ff9ec4",c:"#ffe9a8",d:"#6fd6ff",ink:["#ffffff","#0a0f22",0,.25],rough:.08,metal:0,coat:1,env:.5,knock:[1.7,.65],trail:"#ffc3b8"}),

  S("whale-song","Whale Song","legendary","Like a group chat, one minute at a time, from the bottom of the sea.",{fx:"song",a:"#02172e",b:"#19a7d8",c:"#b8fff4",edge:"#7fd8e8",ink:["#ffffff","#021326",0,.35],rough:.06,metal:0,coat:1,env:.5,knock:[.55,.5],trail:"#48d8ff",land:"ripple"}),
  S("mengs-tea","Tea with the Professor","legendary","Everyone at the table gets a different cup. This one is yours.",{fx:"tea",a:"#6b2c08",b:"#f0a53a",c:"#ffe9b8",edge:"#e9c987",ink:["#fff6dc","#2c1002",0,.2],rough:.05,metal:0,coat:1,env:.55,knock:[1.6,.55],trail:"#ffcf80",land:"steam"}),
  S("the-spark","The Spark","legendary","Everybody swears they have never heard of it.",{fx:"spark",a:"#070a24",b:"#4f7dff",c:"#fff2b0",edge:"#8fa8ff",ink:["#fffbe0","#050820",0,.45],rough:.08,metal:0,coat:1,env:.4,knock:[1.2,.4],trail:"#7f9cff",land:"lightning"}),
  S("engine-of-lethe","Engine of Lethe","legendary","The gods sank the island. The machines were never told to stop.",{fx:"engine",a:"#1b2426",b:"#c58a3c",c:"#4dffe0",edge:"#d9a552",ink:["#eafffb","#07181a",0,.4],rough:.3,metal:.75,coat:.3,env:.9,knock:[.85,.8],trail:"#4dffe0",land:"gears"}),
  S("tree-of-flesh","The Tree of Flesh","legendary","Every eye looked at him. Now they look at the roll.",{fx:"flesh",a:"#5e1420",b:"#b84a4c",c:"#ffd9a0",edge:"#3a0a12",ink:["#fff0dc","#2a040a",0,.25],rough:.25,metal:0,coat:.9,env:.4,knock:[.45,0],trail:"#d8505a",land:"petals"}),
  S("palladia","Palladia","legendary","Back at work, finally named, and unimpressed by your bonus.",{fx:"feather",a:"#2b2440",b:"#e9dcc0",c:"#ffc24a",edge:"#ffc24a",ink:["#fff8e2","#1c1430",.1,.3],rough:.4,metal:.05,coat:.4,env:.45,knock:[1,.35],trail:"#ffe2a0",land:"feathers"}),

  S("ninth-furnace","The Ninth Furnace","legendary","Somebody has to feed it. Tonight it is your turn.",{fx:"furnace",a:"#0d0b0c",b:"#ff5a12",c:"#ffd98a",edge:"#5a5e66",ink:["#fff4d8","#140604",0,.45],rough:.4,metal:.7,coat:.2,env:.8,knock:[.5,.45],trail:"#ff7a24",land:"embers"}),

  S("no-crown","A Dead Whale Is No Crown","secret","The sea chooses.",{fx:"abyss",a:"#010812",b:"#0fb5d6",c:"#e8fff6",edge:"#ffc85a",ink:["#ffffff","#010a14",0,.6],rough:.04,metal:0,coat:1,env:.6,knock:[.5,.8],trail:"#5ff0ff",roll:"whale"}),
  S("storm-that-answers","The Storm That Answers","secret","He insists the storm is his own. It has started to agree.",{fx:"tempest",a:"#120104",b:"#ff2418",c:"#fff0c8",edge:"#ff8a5a",ink:["#fff6d8","#1c0204",0,.7],rough:.06,metal:0,coat:1,env:.45,knock:[.6,.7],trail:"#ff5a3a",roll:"storm"}),
  S("shattered-rose","The Shattered Rose","secret","Five windows, one light. It was only waiting to be put back together.",{fx:"rose",a:"#d5333f",b:"#ffbe3b",c:"#5cc3df",d:"#56c96a",edge:"#ffcb62",ink:["#fffdf2","#170c08",0,.6],rough:.05,metal:0,coat:1,env:.6,knock:[2,.9],trail:"#ffe0a0",roll:"glass"}),
  S("vacant-throne","The Vacant Throne","secret","The last Queen of Walfermarkin left no name. The fires still burn for her.",{fx:"queen",a:"#0b0a0d",b:"#ff6a1a",c:"#ffe2a0",d:"#e9dfcb",edge:"#ffc457",ink:["#fff8e4","#120705",0,.6],rough:.1,metal:.1,coat:1,env:.7,knock:[.6,.9],trail:"#ff9a3c",roll:"forge"})];

export const CASES=[
  {id:"sertoq-market",name:"Sertoq Market Crate",line:"Fish hooks, warm tea and one thing the seller would not talk about.",skins:["kelp","harpoon-iron","whalebone","two-tides","calligraphers-error","window-gariel","window-theren","squid-ink","salt-throne","whale-song","mengs-tea","no-crown"]},
  {id:"lethe-wreck",name:"Wreck of Lethe",line:"Hauled up from a shipping lane that does not exist.",skins:["saltwren","harpoon-iron","blizzard","two-tides","drowned-marble","frozen-lake","window-nullbor","window-ivan","aurora-heights","red-horizon","the-spark","engine-of-lethe","storm-that-answers"]},
  {id:"honata-reliquary",name:"Honata Reliquary",line:"Silk on the outside. Do not ask what is under the silk.",skins:["lantern-orange","tatsudan-silk","tide-pearl","popping-candy","karlisa-bough","silver-prince","window-callum","memory-crystal","purple-undeath","tree-of-flesh","palladia","shattered-rose"]},
  {id:"nachtenburg-strongbox",name:"Nachtenburg Strongbox",line:"Banker's iron, still warm. The key was thrown in a furnace.",skins:["barge-coal","foundry-brick","rail-rust","twelfth-charter","palace-glass","resonance-conductor","iron-lord","quiet-ledger","crown-pour","emote-battery","ninth-furnace","engine-of-lethe","vacant-throne"]}];

const BY=new Map(SKINS.map(s=>[s.id,s]));
/** The skin with this id, or the standard set. */
export const skin=id=>BY.get(id)||SKINS[0];
/** The next rarity up, or null after the last. */
export const upgrade=r=>{const i=RARITY.findIndex(x=>x.id===r);return i<0?null:RARITY[i+1]?.id??null};
/** Opens a case: first the rarity by its odds, then any skin of that rarity in the case (all equally likely), then its shine. */
export function draw(caseId,rng=Math.random){const c=CASES.find(x=>x.id===caseId);if(!c)return null;let n=rng(),r=RARITY[0];for(const x of RARITY){r=x;if((n-=x.odds)<0)break}
  const L=c.skins.filter(id=>BY.get(id).rarity===r.id);return{skin:L[Math.min(L.length-1,Math.floor(rng()*L.length))],shine:Math.round(rng()*1e4)/1e4}}
