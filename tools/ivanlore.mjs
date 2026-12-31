// What Ivan's player's notes add: Ivan's life, Votia, the Veiled Cup and the study of Ki. The books they come from are in public/texts (see texts.mjs).
const H="*(History of Ivan Myrkov)*",VC="*(On the Veiling of the Cup)*",AG="*(The Veiled Cup Through the Ages)*",TL="*(Official Timeline of the Veiled Cup)*",RS="*(Recovered Scripture)*",HV="*(The Tsardom of Votia)*",CG="*(Cutzia Cultural Guide)*",LM="*(The Landmarks of Votia)*",LK="*(Lake Khristynar study)*",VY="*(House Vyrnov papers)*",KO="*(House Kovaleskaya papers)*",UN="*(History of the University)*",BV="*(The Birth of Viazhechia)*",KA="*(Karlisa's Independence)*",FR="*(Report on the Fracturing of the Veil)*",KP="*(Ki research papers)*",TH="*(The Silence That Speaks)*",RV="*(Revisions in Field Perception)*",P="*(Ivan's player)*";
const VEIL="Way of the Veiled Cup",VOTIA="Cutzia of Votia",VIAZ="Cutzia of Viazhechia";
const e=(name,cat,add,o={})=>({name,cat,aliases:o.aliases||[],add,links:(o.links||[]).map(([to,label,back])=>back?[to,name,label]:[name,to,label]),...(o.docs?{docs:o.docs}:{})}),more=(name,add,o={})=>({...e(name,null,add,o),cat:undefined});
const land=(name,line,facts,al=[])=>e(name,"places",`${line}\n\n${facts}`,{aliases:al,links:[[VOTIA,"is in"]],docs:["landmarks-of-votia"]});
export const ivan=[
more("Ivan Myrkov",`### Winterborn

- Born in Winterfall Basin during the White Shroud Winter, one of Votia's coldest, to Artyom and Ksenia Kresnikov. ${H}
- Fell through lake ice at eight, and was pulled out by his father. What he remembers is not the pain but the clarity. ${H}
- Lost his father at twelve and his mother at fourteen. In his grief his skin paled to a frostbitten blue, white ran through his black hair, and his purple eyes dulled to silver. ${H}
- Walked for days through ice storms and collapsed at the gates of the Monastery of the Silent Toast, where Elder Svetlana found him and trained him herself. ${H}

### The scholar

- Reached in months what takes other monks years: fear-silence in three weeks, a measurable flow of Ki in four months. ${H}
- Was sent to the University of Novobirisk by a Zavtra-Provod, a "Tomorrow Passage", earlier than any trainee in living memory. ${H}
- Founded Ki Field Kinetics there, on the idea that Ki is a field outside the body that people tune into. ${H}
- Known among scholars as the Interpreter of the External Field, and the youngest teacher in his school's history. He taught breathing in the snow. ${H}
- Set out at thirty-three with a wooden bowl from Svetlana, carved from Winterfall pine: "Carry emptiness into the world. Fill others with warmth where it lacks." ${H}

### What moves him

- He wants to know whether his grief is emptied or only buried, to carry warmth to strangers, and to be ready one day to take Svetlana's place. ${H}
- Quiet, blunt and loyal: anyone who shares a cup with him is under his protection. ${H}
- Never drinks alone, because of how his mother died. ${H}

### Sources differ

- His written history says raiders displaced from the Julicani killed his father. At the table, he learned it was Aquila. *(History of Ivan Myrkov; Session 23)*`,{docs:["ivan-history","silence-that-speaks","revisions-in-field-perception","way-of-the-veiled-cup"],links:[["Elder Svetlana","was trained by"],["University of Novobirisk","taught at"],["Winterfall Basin","was born in"],["Monastery of the Silent Toast","was raised at"],["Ki and the harmonic field","studies"],["Alesandr Vyrnov VII","was mentored by"]]}),
more("Elder Svetlana",`- Called the Still-Hearted. She once stood unmoving for 14 hours on the ice of Lake Khristynar. ${LK}
- Senior Elder of the Monastery of the Silent Toast, and Votian by birth. ${AG}
- Her reforms joined the three sipples again without erasing what sets them apart: "The Cup is whole only when all three are honored." ${AG}
- Took in Ivan and trained him herself. ${H}
- Wrote with Naya Ezuki that the Dias is cracking. ${FR}
- The Tsar named her "Winter Saint in Waiting". ${HV}`,{aliases:["Svetlana the Still-Hearted","Elder Svetlana the Still-Hearted"],docs:["fracturing-of-the-veil"],links:[["Monastery of the Silent Toast","is the senior elder of"],["The three sipples","reunited"],["Naya Ezuki","wrote about the Dias with"]]}),
more("Ilarion",`### His life

- Born Ilarion Kresnov in I.17, and trained as a scribe in the Votian capital until the Iron Age drove him into the taiga. *(On the Veiling of the Cup; The Veiled Cup Through the Ages)*
- Fell through the ice of Lake Khristynar in I.42. Hunters pulled him out muttering, "The cup must be emptied." ${VC}
- What he felt there became the Emptying, the heart of the Veiled Cup. ${VC}
- Lived for 25 years as a hermit, taking drink only when it was shared. ${AG}
- Died in I.149, reportedly without a trace of frostbite. The order split over his teaching soon after. ${VC}
- Supposedly had a part in the making of the Dias. ${P}`,{aliases:["Ilarion Kresnov"],docs:["recovered-scripture"],links:[["Lake Khristynar","nearly drowned in"],["The Emptying","taught"],[VEIL,"founded"]]}),
more(VEIL,`### What it teaches

- Ki flows best in a body emptied of fear, and best of all when it is shared. ${VC}
- "Veiled" is for the barrier between mortals and gods, "Cup" for the body that holds Ki. ${VC}
- Aon IV is its symbol, not a god it expects to answer. ${AG}

### Its history

- Grew from three people of the Iron Age: Ilarion, Sister Marusiya and Saint Yaroslav. ${AG}
- Settled in I.140 at the Monastery of the Silent Toast, above Lake Khristynar. ${TL}
- Split into the Frost, Red and Hearth Sipples after Ilarion died. ${VC}
- Spread to Viazhechia, Tongia, Sovaria and Haramia, and later to the Altyurt Horde. ${TL}
- Went underground in Feld when all religion was outlawed. ${TL}
- Older tablets hint that something like it existed before Ilarion, with four cups instead of three. ${AG}`,{docs:["veiling-of-the-cup","veiled-cup-through-the-ages","veiled-cup-timeline","recovered-scripture","way-of-the-veiled-cup"],links:[["Lake Khristynar","began at"]]}),
more("The three sipples",`### The three branches

The histories of the Veiled Cup know the three sipples as branches of the order, each with its own reason to drink.

- **Frost Sipple:** drink to empty yourself. Austere, and strongest in Votia. ${VC}
- **Red Sipple:** drink to join with others. It grew in Viazhechia, and its monks became diplomats. ${VC}
- **Hearth Sipple:** drink to remember the dead. It took root in Haramia. ${VC}
- "Three rivers flow into one lake," wrote Elder Brennov in I.172. ${RS}
- The Pre-Ilarionic Tablets speak of a fourth cup, and say the Veil will thin when it is found. ${RS}`,{aliases:["Frost Sipple","Red Sipple","Hearth Sipple","Three Sipps","Three Sipps Schism"],links:[[VEIL,"are the branches of"]]}),
more(VOTIA,`### Its story

- Began as the Seven Basin Clans. Tsar Volnyak the Greyback united five of them around 800 years before the Iron Age. ${HV}
- Came through the Iron Age scarred by shockwaves, dark months and red skies, but never saw a god set foot on it. ${HV}
- Lost Viazhechia in the War of Peace, then Karlisa in R.247. *(The Tsardom of Votia; Karlisa's Independence)*
- Sheltered monks fleeing Feld, and secretly paid for the Silent Fire Circles. ${HV}
- Its great houses sit together on the Council of Winter Houses. ${VY}

### Sources differ

- The Nations Outline gives Khristynar as the capital. The House Kovaleskaya papers call Novobirisk the capital. *(Nations Outline; House Kovaleskaya papers)*
- Older books speak of a Tsar, the Nations Outline of a Cutzig. *(The Tsardom of Votia; Nations Outline)*`,{docs:["history-of-votia","cutzia-cultural-guide","landmarks-of-votia"]}),
e("The Cutzia","culture",`The old clans of the Votian tundra and lakeside, whose customs shaped both the nation and the Veiled Cup.

- Live in clans called Rodiná, joined by blood, marriage, adoption or oath. The Myrkov guard the lake, the Veshlun guide through forests, the Dravos hunt, and the Chaskir trade in the mountains. ${CG}
- Choose leaders for the task at hand: a Zoravik to speak, a Sirok for the road, a Pyotrik to keep the fire. ${CG}
- Never drink alone, and flick the first drop into the snow "for those who did not survive last winter". ${CG}
- Three cups are the rule: Kinship, Memory and Resolve. ${CG}
- Speak slowly, with long pauses. "The winter is long; your path is short" means you haven't thought it through. ${CG}
- Everyone eats from one pot, and the youngest serves the eldest first. ${CG}
- Ivan's surname, Myrkov, is also the name of the clan that guards the lake. ${CG}`,{aliases:["Cutzian","Cutzians","Rodiná","Rodiná Myrkov"],docs:["cutzia-cultural-guide"],links:[[VOTIA,"are the old clans of"],["Lake Khristynar","live around"]]}),
e("Rishka","culture",`The hot, spiced drink of the Cutzia, ladled from a shared bowl.

- Made from barley, pine resin, fermented berries and snowmelt. ${CG}
- Ivan used small ritual doses of it in his experiments at Lake Khristynar. ${H}`,{links:[["The Cutzia","is the drink of"]]}),
e("Lake Khristynar","places",`The sacred lake of Votia, where Ilarion fell through the ice and the Veiled Cup began.

- Called the Still Heart, the Silent Cup and the Breathless Mirror. Words spoken on it are said to sink into the ice. ${LK}
- Its ice broke in I.12, when Praed fought other gods far to the south, and has never frozen evenly since. ${LK}
- The Monastery of the Silent Toast stands in the cliffs on its north rim. ${LK}
- In R.617 all wind within 3 km of it stopped for exactly 90 seconds during a snowstorm. ${FR}
- Monks near it have reported "a presence walking beneath the ice". ${LK}
- Votia guards it and refuses every outside claim. ${LK}`,{docs:["lake-khristynar"],links:[[VOTIA,"is in"]]}),
e("Monastery of the Silent Toast","places",`The mother house of the Veiled Cup, carved into the cliffs above Lake Khristynar.

- Founded in I.140, with one great hall, one fire and one enormous wooden bowl. ${AG}
- Its underground annex, the Silent Chamber, is where forty monks wrote down the order's teachings from R.260 to R.280. ${AG}
- Ivan collapsed at its gates at fourteen. ${H}`,{aliases:["The Monastery of the Silent Toast","Silent Toast"],links:[[VEIL,"is the mother house of"],["Lake Khristynar","overlooks"]]}),
land("Winterfall Basin","A wide bowl of spruce forest, marsh and frozen rivers, called the cradle of early Votia.",`- "All Votians descend from those who survived the first long winter," its people say. ${LM}
- Its fog never fully lifts. ${LM}
- Ivan was born here, and his family's farmstead was raided here when he was twelve. ${H}`,["The Winterfall Basin"]),
land("Aurora Heights","A plateau where Votia's auroras are brightest and compasses go astray.",`- Votians call the auroras "the sky remembering". ${LM}
- On bright nights the pull of Ki here runs 35 to 50% stronger, and sleepers dream of endless stairs and someone "waiting beyond the sky". ${FR}`,["The Aurora Heights"]),
land("Sunder-Ice Rift","A dead-straight fissure almost 14 km long, left by the war of the gods.",`- It trembles faintly every year on the anniversary of the Dias. ${LM}
- Scholars think it may mark where the Dias "rooted" itself into Dynera. ${FR}`,["The Sunder-Ice Rift","Sunder-Ice"]),
land("Icewind Coast","Votia's northern shore, of constant wind, sea ice and towering waves.",`- Legends say drowned souls ride its storms. ${LM}
- Monks practise standing still in the gales, and some hear voices. ${LM}`,["The Icewind Coast"]),
land("Frostplain Expanse","The treeless white heart of Votia, where wind carves the snow into ribs.",`- Crossing it marks the coming of age for many young Votians. ${LM}
- "The Frostplain shows the truth of a monk's emptiness." ${LM}`,["The Frostplain Expanse","The Frostplain"]),
land("Dragon's Breath Crags","A maze of razor rock with shards of ice on the wind.",`- Old clans said a serpent god slept below and shaped them with its last breath. ${LM}`,["The Dragon's Breath Crags"]),
land("Bleakmarsh Lowlands","Half-frozen bogs in western Votia, called the land that drinks men.",`- Its drifting ghost lights are said to be the lost. ${LM}
- Hearth Sipple monks go there to mourn. ${LM}`,["The Bleakmarsh Lowlands","Bleakmarsh"]),
land("Snowholme Pines","Votia's thickest forest, which sings when the winter wind blows.",`- Its largest trunks are called Speaker Trees, and children are brought there to be named. ${LM}`,["The Snowholme Pines"]),
land("Shivering Steppes","Open cold grassland near the Julicani border.",`- A traditional route of the Empty March runs across it. ${LM}`,["The Shivering Steppes"]),
land("Cradle-Ice Caves","Blue ice caverns under southeastern Votia, warmed by vents.",`- The first Votians wintered in them. Monks now go there for the silence, and some see visions. ${LM}`,["The Cradle-Ice Caves"]),
land("Glassfrost Falls","A waterfall whose drops freeze before they reach the ground.",`- Votians count it a blessing of winter. ${LM}`,["The Glassfrost Falls"]),
land("Frostmaw Chasm","A deep chasm at the edge of the Frostplain that breathes warm air.",`- Legend says something ancient sleeps in it. ${LM}
- Trances fail here, fear comes from nowhere, and heartbeats echo. ${LM}`,["The Frostmaw Chasm"]),
land("Starless Tarn","A perfectly round mountain lake that reflects no light.",`- Freezes only on full moons. ${LM}
- Monks describe its water as "quiet in the wrong way". ${LM}`,["The Starless Tarn"]),
e("Sister Marusiya","people",`Marusiya the Unmoving, one of the three founders of the Veiled Cup.

- Stood outside for three days in a storm made by the gods, holding a shelter's door shut, and lived. ${AG}
- "I left my fear outside my body and stood as if I were only bone and muscle." ${AG}
- Began the Tempering, the rite of entering icy water. ${VC}`,{aliases:["Marusiya","Sister Marusiya the Unmoving","Marusiya of Northwind"],links:[[VEIL,"was a founder of"],["The Tempering","began"]]}),
e("Saint Yaroslav","people",`Yaroslav the Hollow-Hearted, a caravan guide who became a saint of the Veiled Cup.

- Led starving refugees across the taiga during a famine, walking in a trance and giving his own food away. ${VC}
- Asked how he knew the way, he said, "My body walks. I do not." ${RS}
- His walk became the Empty March. ${VC}`,{aliases:["Yaroslav","Saint Yarolav","Yaroslav the Hollow-Hearted","Yaroslav of Krya"],links:[[VEIL,"was a founder of"],["The Empty March","began"]]}),
e("Master Baryshun","people",`A Tongian fighter who beat three Feldian duelists half-drunk and with his eyes closed.

- Founded the Hook-Forged branch of the Veiled Cup's fighting forms. ${VC}`,{aliases:["Baryshun","Master Baryshun of Tongia"],links:[["Principality of Tongia","is from"],[VEIL,"reshaped the fighting forms of"]]}),
e("Bishop Venedikt","people",`A bishop of Haramia who joined Veiled practice to his country's funeral rites. ${VC}`,{aliases:["Bishop Venedikt of Haramia"],links:[["Holy Kingdom of Haramia","is from"]]}),
e("Elder Ksenia of Viazhechia","people",`The elder who turned the Red Sipple's drinking into an art of diplomacy.

- "The Votians empty themselves to endure; the Viazhechians empty themselves to listen." ${RS}`,{links:[[VIAZ,"is from"],["The three sipples","shaped the Red branch of"]]}),
e("Ivan's parents","people",`Artyom and Ksenia Kresnikov, homesteaders of Winterfall Basin.

- Artyom pulled Ivan from a frozen lake when he was eight, and died four years later buying time for his family to hide. ${H}
- Ksenia survived, but sank into silence and drank alone. She died when Ivan was fourteen. ${H}
- In the memory Ivan later saw, Artyom's killer was Aquila. *(Session 23)*`,{aliases:["Artyom Kresnikov","Ksenia Kresnikov","Artyom and Ksenia Kresnikov"],links:[["Ivan Myrkov","are the parents of"],["Aquila","were attacked by"]]}),
e("The Emptying","culture",`Vy-Pusteniye, the first teaching of the Veiled Cup: let go of fear until only the body moves.

- Ilarion found it while drowning. ${VC}
- "Emptiness is not death. It is life unburdened." ${RS}
- The Cutzia kept an older form of it, kneeling in snow and breathing out into the wind. ${CG}`,{aliases:["Vy-Pusteniye"],links:[[VEIL,"is the heart of"]]}),
e("The Tempering","culture",`A Veiled Cup rite of entering cracked, freezing lakes to leave fear behind.

- Goes back to Sister Marusiya's three days in the storm. ${VC}`,{links:[[VEIL,"is a rite of"]]}),
e("The Empty March","culture",`A fasting walk across frozen land, half-sober, trusting the body to find the way.

- Follows Saint Yaroslav's march, and is walked every year. ${VC}`,{aliases:["Empty March"],links:[[VEIL,"is a rite of"]]}),
e("The Communal Bowl","culture",`One bowl passed between many hands, and the reason no Veiled monk drinks alone.

- Began in the Winter of a Hundred-Thousand Shadows, when every fire in northern Votia went out. ${VC}
- "A shared cup conquers despair. A lonely cup welcomes it." ${RS}`,{aliases:["Communal Bowl","Communal Cup","The Communal Cup"],links:[[VEIL,"is a rite of"],["The Winter of a Hundred-Thousand Shadows","began in"]]}),
e("The Binding Toast","culture",`A shared drink that vows two people will survive together.

- Came out of the Sobbing Winter, when monks carried infused mead from village to village. ${VC}
- Used for vows, treaties and marriages. ${P}
- Ivan used it on the road to protect his companions. ${H}`,{aliases:["Binding Toast","Binding Toasts"],links:[[VEIL,"is a rite of"],["The Sobbing Winter","came out of"]]}),
e("The Winter of a Hundred-Thousand Shadows","history",`Months of the late Iron Age when no fire would stay lit in northern Votia.

- A shockwave from the gods' war put out every flame. Villagers piled together in the dark and passed one bowl around. ${AG}
- Those who drank alone did not live to see spring. ${RS}
- Bogdan Vyrnov wrote its best record, without lighting a fire himself. ${VY}

### Sources differ

- The Veiled histories put it between I.80 and I.89. The House Vyrnov papers say I.47. *(The Veiled Cup Through the Ages; House Vyrnov papers)*`,{aliases:["Winter of a Hundred-Thousand Shadows"],links:[[VOTIA,"happened in"]]}),
e("The Sobbing Winter","history",`A failed harvest and early freeze in Viazhechia, around R.227.

- Monks brought weak spirits, vigils and training to the villages, and their nightly vows became the Binding Toast. ${AG}`,{aliases:["Sobbing Winter"],links:[[VIAZ,"happened in"]]}),
more("The War of Peace",`- Began with taxes: after a bad harvest, the Tsar's ministers squeezed the lands south of the Curova Mountains. ${BV}
- The southerners never outfought the north. They closed the mountain passes and stopped the grain. ${BV}
- Monks poured one bowl between two armies and asked who would spill a kinsman's blood before emptying it. "No one stepped forward." ${BV}
- Ended with the Treaty of Two Winters, named for how long the talks took. ${BV}

### Sources differ

- The Birth of Viazhechia dates it R.0 to R.12. The Veiled histories give R.23. *(The Birth of Viazhechia; The Veiled Cup Through the Ages)*`,{docs:["birth-of-viazhechia"],links:[[VOTIA,"divided"],[VIAZ,"created"]]}),
e("The Quiet Sundering","history",`Karlisa's peaceful break from Votia in R.247, over the right to study freely.

- Votia limited what could be published about Ki. Karlisa answered with seven banned manuscripts in a month. ${KA}
- It declared itself "an Autonomous Republic of Thought and Hearth", and Votia let it go to avoid bloodshed. ${KA}
- Votia's research fell by almost 60% afterwards, in what it calls the Frost of Doubt. ${KA}`,{aliases:["Quiet Sundering"],docs:["karlisas-independence"],links:[["United Kingdom of Karlisa","created"],[VOTIA,"divided"]]}),
e("The Silent Fire Rebellion","history",`Non-violent resistance in Feld in R.501, after decades of outlawed worship.

- It didn't change the law, but tied the Veiled Cup to restraint and quiet defiance. ${AG}
- A single candle beside a shared bowl became its sign. "Light one candle. Only one. Fire is rebellion enough." ${RS}`,{aliases:["Silent Fire Rebellion"],links:[["Republic of Feld","happened in"],["Silent Fire Circles","grew out of"]]}),
e("Silent Fire Circles","factions",`Secret Veiled Cup circles in Feld, meeting in basements since worship was banned in R.455.

- They light one candle, share one bowl and disguise prayers as toasts. ${AG}
- One circle reported a shared vision of a hall of black glass, with cracks spreading overhead. ${FR}`,{aliases:["The Silent Fire Circles","Silent Fire Circle"],links:[["Republic of Feld","hide in"],[VEIL,"keep the rites of"]]}),
e("The Thirty of Karlisa","history",`Thirty monks who stood motionless and half-drunk in a blizzard for nine hours to answer Karlisa's doubters.

- Their Demonstration of Stillness won funding for the study of Ki. ${VC}

### Sources differ

- The trial is dated R.202 in one history and R.412 in another. *(The Veiled Cup Through the Ages; On the Veiling of the Cup)*`,{aliases:["Demonstration of Stillness","Nine-Hour Blizzard Trial"],links:[["United Kingdom of Karlisa","happened in"],[VEIL,"defended"]]}),
e("The Pre-Ilarionic Tablets","texts",`Stone tablets found around R.560 near a ruined Votian shrine, older than the Veiled Cup.

> "...Four Cups under the winter sky..."
> "...When the fourth is found, the Veil shall thin..."
> (Recovered Scripture)

- They suggest Ilarion revived something older than himself. ${AG}`,{aliases:["Pre-Ilarionic Tablets","Pre-Ilarionic Fragments"],docs:["recovered-scripture"],links:[["The three sipples","hint at a fourth beside"],[VOTIA,"were found in"]]}),
e("House Vyrnov","houses",`The Votian house that keeps the nation's memory, and says it rules nothing.

- **Seat:** Novobirisk

- "What is endured must be remembered." Its arms are a half-filled black bowl with a silver spiral. ${VY}
- Gave up three settlements in the Iron Age to save its records. ${VY}
- By its own law, the Cold Separation, a serving High Chronicler may never hold power. ${VY}
- Keeps the Deep Hall, and inside it a sealed level called the Black Spiral. ${VY}`,{aliases:["Vyrnov","House Vrynov"],docs:["house-vyrnov","history-of-house-vyrnov","figures-of-house-vyrnov"],links:[[VOTIA,"is a house of"],["The Deep Hall","keeps"],["Novobirisk","has its seat in"]]}),
e("The Deep Hall","places",`House Vyrnov's archive, cut into the rock under Novobirisk.

- Holds stone tablets, survivor rolls and every vote of the houses since R.0. ${VY}
- Its sealed level, the Black Spiral, opens only to the head of the house and one sworn Veiled witness. It is rumoured to mention Praed before I.0. ${VY}`,{aliases:["The Black Spiral","Black Spiral"],links:[["Novobirisk","lies under"]]}),
e("Alesandr Vyrnov VII","people",`High Chronicler of Votia, and Ivan's mentor.

- Author of *The Cold Does Not Lie* and the standard histories of Votia and the Veiled Cup. *(House Vyrnov papers; On the Veiling of the Cup)*
- Called "the most dangerous man who cannot act": he knows the Iron Age better than anyone alive, and may not use it. ${VY}`,{aliases:["Alesandr Vyrnov","High Chronicler Alesandr Vyrnov VII"],docs:["history-of-votia","veiling-of-the-cup"],links:[["House Vyrnov","belongs to"]]}),
e("Mikhail Vyrnov VI","people",`Head of House Vyrnov, who almost never speaks. When he does, votes move.

- Winter Steward of Yukia, and father of Alesandr VII. ${VY}`,{aliases:["Mikhail Vyrnov"],links:[["House Vyrnov","leads"],["Alesandr Vyrnov VII","is the father of"]]}),
e("Taisia Vyrnova","people",`Taisia of the Silent Ink, who wrote down the first Veiled rites and refused to take the vows.

- "The cup must remain answerable to the ledger." ${VY}`,{aliases:["Taisia Vyrnova of the Silent Ink"],links:[["House Vyrnov","belongs to"],[VEIL,"recorded the first rites of"]]}),
e("Bogdan Vyrnov","people",`Bogdan the Unburned, who lived through the Winter of a Hundred-Thousand Shadows without lighting a fire. ${VY}`,{aliases:["Bogdan Vyrnov the Unburned","Bogdan the Unburned"],links:[["House Vyrnov","belongs to"],["The Winter of a Hundred-Thousand Shadows","recorded"]]}),
e("House Kovaleskaya","houses",`The house that governs Votia's capital by order, drill and counting everyone.

- **Seat:** Novobirisk

- Founded by Yelena Kovaleskaya, "the First Standard", whose boldest act was to count every household. ${KO}
- Holds that "the city must never become an army", and kept soldiers out of the capital. ${KO}
- Enforced Feld's limits on worship in the capital under Anastasia III, which the monks have not forgotten. ${KO}
- Has never handed authority to the Veiled Cup: "Faith inspires. Structure sustains." ${KO}`,{aliases:["Kovaleskaya","House Kovoleskaya"],docs:["history-of-house-kovaleskaya","figures-of-house-kovaleskaya"],links:[[VOTIA,"is a house of"],["Novobirisk","governs"],["House Vyrnov","is a rival and partner of"]]}),
e("Marek Kovaleskaya V","people",`Head of House Kovaleskaya, called the Unifier of Quiet Streets.

- Reopened sealed archives to House Vyrnov, and set up councils between citizens and the Veiled. ${KO}`,{aliases:["Marek Kovaleskaya"],links:[["House Kovaleskaya","leads"]]}),
more("Novobirisk",`- Seat of House Vyrnov, and governed by House Kovaleskaya, whose papers call it the capital of Votia. *(House Vyrnov papers; House Kovaleskaya papers)*
- Lies over the Deep Hall. ${VY}`),
e("University of Novobirisk","places",`Votia's great university, where Ivan studied and taught.

- Founded in R.22 as the Royal Academy for Natural Law and Cold-Land Studies, with fewer than 80 people. ${UN}
- Its scholars and the Veiled monks have studied Ki together, and argued about it, for six centuries. ${UN}
- Its School of Ki Dynamics is where Ivan lectured. ${H}
- Works with the Veiled Cup on the Cracking Dias Project. ${UN}
- Lin Ahira studied Dyneran ecosystems in Novobirisk. *(Gariel's Journal Pt. 2)*`,{aliases:["The University of Novobirisk"],docs:["university-of-novobirisk"],links:[["Novobirisk","is in"],["Ki and the harmonic field","studies"]]}),
e("Ki and the harmonic field","cosmos",`Ki, the strength that monks train, and the field that Ivan says it comes from.

- Monks teach that Ki moves in the body once fear is gone. ${VC}
- Ivan's thesis says it isn't made by the body at all. It is a standing wave in the world, and people tune into it. ${TH}
- The field underneath is called the Substructural Harmonic Field, and is thought to be older than the gods. ${KP}
- The Dias didn't create Ki. It took away the noise of the gods, so people could notice it. ${KP}
- Being half-drunk lets people sense the field, which is why the Veiled drink. ${TH}
- A year on, Ivan found that monks feel changes in it 200 to 900 milliseconds before they happen. ${RV}
- "Ki is not a ladder. It is a river. You do not climb rivers. You enter them." ${H}`,{aliases:["Substructural Harmonic Field","Ki Field Kinetics","Unified Ki Theory","Vital Field Model","Stable Local Harmonic Field"],docs:["silence-that-speaks","revisions-in-field-perception","vital-field-model","ki-mathematical-appendix","applications-of-unified-ki-theory","structural-origin-of-ki"],links:[[VEIL,"is trained by"],["The Dias","was uncovered by"]]}),
e("The cracking of the Dias","cosmos",`The theory that the barrier between gods and mortals is wearing thin.

- Ki has grown 9 to 13% stronger in 80 years, fastest in the last fifteen. ${FR}
- 72 "Dias tremors" were counted in 25 years, often on solstices and on the anniversary of the Dias. ${FR}
- People who feel them speak of determination, sorrow and duty, not contempt, so the authors doubt it is Praed. ${FR}
- They see three futures: faint voices, holes at certain places, or a full collapse. ${FR}
- "The seal, like all things, must eventually weather," say the theologians of Haramia. ${AG}`,{aliases:["Dias tremors","Dias Tremors","Cracking Dias","Cracking Dias Hypothesis","Cracking Dias Project"],docs:["fracturing-of-the-veil"],links:[["The Dias","is happening to"],["Lake Khristynar","shows at"],["Sunder-Ice Rift","shows at"],["Aurora Heights","shows at"]]}),
more("The Dias",`- Scholars in Votia and Tatsuda argue it behaves like a membrane under strain, and that it is cracking. ${FR}

### Sources differ

- The Veiled Cup's histories date it to I.212. The world timeline ends the Century of Iron in CI.215. *(Official Timeline of the Veiled Cup; World timeline)*`,{docs:["fracturing-of-the-veil"]}),
more("Naya Ezuki",`- Wrote the report on the cracking of the Dias with Elder Svetlana. Three long-standing enchantments at Lelin had failed at once, and monks from Narin had to help steady them. ${FR}`,{docs:["fracturing-of-the-veil"]}),
more("Praed",`- House Vyrnov's sealed archive is rumoured to mention THEM before THEIR recorded birth. ${VY}`),
more(VIAZ,`- Its lands were once Votia's Southern Marches, warmer, and closer to foreign trade. ${BV}
- Its first ruler, Tsar Mila I, set up councils so that regions were heard beside nobles. ${BV}
- Took in the Veiled monks as partners, and gave the Red Sipple its home. ${BV}`,{docs:["birth-of-viazhechia"]}),
more("United Kingdom of Karlisa",`- By Votian accounts it began in R.190 as a Votian trade colony, and left in R.247 in the Quiet Sundering. ${KA}
- Its Learning Hall became the University of Karlisa in R.251. ${KA}`,{docs:["karlisas-independence"]}),
more("Curova Mountains",`- Called the Stone Spine of the North. They run from the Sea of Ice to the plains of Sovaria. ${LM}
- At some high passes monks describe the air "vibrating like a second heartbeat". ${LM}`),
more("Altyurt Tribe",`- Its sailors took up Veiled Cup customs around R.588: shared drink against storms, and breathing for sleepless watches. ${AG}`),
more("Republic of Feld",`- Outlawed all religion in R.455, which drove the Veiled Cup underground. ${TL}`),
more("Holy Kingdom of Haramia",`- Took up the Veiled Cup's Hearth Sipple, and mourns its dead with a shared bowl. ${AG}`),
e("Orlun Vess","people",`High Dean at the University of Novobirisk, who directs its institute for studying the Dias. ${FR}`,{aliases:["High Dean Orlun Vess"],links:[["University of Novobirisk","works at"],["The cracking of the Dias","studies"]]}),
e("Riala Morn","people",`Dean of a School of Ki Dynamics, and one of the first to argue that Ki changed when the Dias rose.

- The report on the Dias places her at the University of Karlisa. The Ki papers place her at Novobirisk. *(Report on the Fracturing of the Veil; Ki research papers)*`,{aliases:["Dean Riala Morn"],links:[["Ki and the harmonic field","studies"]]}),
e("Hendrik Sorn","people",`The mathematician behind the Vital Field Model of Ki. ${KP}`,{aliases:["Dr. Hendrik Sorn"],links:[["Ki and the harmonic field","wrote the equations for"]]}),
e("Talya Verun","people",`Magister of the Arcane Interface Laboratory, who studies where Ki and magic meet.

- Was also among the critics of Ivan's thesis. ${RV}`,{aliases:["Magister Talya Verun","Magister Verun"],links:[["Ki and the harmonic field","studies"]]}),
e("Seredin Markuv","people",`Archivist-Professor at Novobirisk, who wrote the books on Votia's landmarks, its sacred lake and its university.

- "Votia chose to remember who it had always been. Karlisa chose to become what it had never been before." ${KA}`,{aliases:["Archivist-Professor Seredin Markuv"],docs:["landmarks-of-votia","lake-khristynar","university-of-novobirisk","karlisas-independence"],links:[["University of Novobirisk","works at"]]}),
e("Edda Ralov","people",`A Karlisan-born historian at Novobirisk, who retold the birth of Viazhechia from the southern side. ${BV}`,{aliases:["Dr. Edda Ralov"],docs:["birth-of-viazhechia"],links:[["University of Novobirisk","works at"]]}),
e("Alexi Petrov","people",`The professor who collected the recovered scripture of the Veiled Cup. ${RS}`,{aliases:["Prof. Alexi Petrov"],docs:["recovered-scripture"],links:[["University of Novobirisk","works at"]]}),
e("Tsar Volnyak the Greyback","people",`The chieftain who founded the Tsardom of Votia, around 800 years before the Iron Age.

- United five of the seven Basin Clans through marriages, duels and shared oaths. ${HV}
- Won at Nalu's Crossing, where his warriors stood knee-deep in freezing water for hours. ${HV}`,{aliases:["Tsar Volnyak","Volnyak the Greyback"],links:[[VOTIA,"founded"]]}),
more("Illium","",{aliases:["Ilium Amari"]}),
more("The ages of Dynera",`- The Votian books count differently: Iron from I.0 to I.212, then Renewal (0 to 200 R.), Progress (200 to 400), Dolor (400 to 520) and the Modern Era. *(The Veiled Cup Through the Ages)*`)];
export const ivanSession1=`### Ivan's account

From Ivan's player's notes on the first session, lightly tidied.

- He sat alone in the Olde Shield Inn over his research when the pirates' fire broke out. Callum saved him in the fight, and Nullbor struck the last blow.
- The party spared Warnelker, a former pirate. Lörin recognised Gariel, who let slip that he was a prince.
- The attack was a distraction. The Drunken Barnacle meant to steal the crown from the King's Vault, and Callum pressed Lörin until he said so.
- A trapdoor hidden by a spell lay under a moved statue. The liquid in the crypt below ate through Ivan's shoes.
- Ivan took an ornate gemstone sword with a white queen. One pirate's teardrop tattoo sent Gariel into a rage.
- In the last books, empty but for one page each, Ivan found the poem of the Peacemaker, and had the idea to "marry" the two chess pieces on the map.
- The old capital's name on the map changed when he did, and the door at the end of the hall opened on two lecterns.
- Empty scrolls burned as they should. The writing on the Holy Empire's scrolls glowed faintly in the fire.
- Ivan prayed to the Holy Empire of Eries itself. Wind and red lightning built up around its lectern and began to tear the crypt apart, and he shouted for the others to hurry.
- As Gariel reached for the crown, they heard clapping behind them. Nobody was there, only blue forget-me-nots growing from the ground.`;
export const ivanLore=[{id:"ages-by-the-votian-books",title:"The ages, by the Votian books",fixed:true,entities:[],links:[],md:`Votian scholars count the Iron Age from the birth of Praed (I.) and the years since the Dias as Renewal (R.). Their ages don't line up with the world timeline above, which is the count the campaign uses.

- **I.0:** the Holy Kingdom of Eries succeeds in birthing Praed, and the Iron Age begins.
- **I.4 to I.140:** the war of the gods spreads. Votia is scarred and emptied by its shockwaves.
- **I.42:** Ilarion falls through the ice of Lake Khristynar.
- **I.90 to I.120:** Ilarion, Sister Marusiya and Saint Yaroslav's practices come together.
- **I.140:** the Monastery of the Silent Toast is founded.
- **I.212:** Sir Liviticus V completes the Dias, and the Iron Age ends.
- **0 to 200 R., the Age of Renewal:** survivors resettle, borders reform, and the Veiled Cup spreads quietly.
- **R.247:** Karlisa leaves Votia in peace. The Age of Progress has begun.
- **R.300 to R.380:** cultures argue over what Ki is.
- **R.400, the Age of Dolor:** fear of Ki grows, and monks are watched or suppressed.
- **R.455:** Feld outlaws all religion.
- **R.501:** the Silent Fire Rebellion.
- **R.520, the Modern Era:** Elder Svetlana reunites the three sipples.
- **R.580:** scholars at Novobirisk and in Karlisa work out Ki as a field.`}];
// Pictures of people, whole and uncropped so the artists' signatures stay on them.
export const art={"aquila":"aquila","cibren-zith":"cibren-zith","deduce-brightmeer":"deduce-brightmeer","huai-lu-meng":"huai-lu-meng","the-infernal-correspondent":"infernal-correspondent","keon":"keon","l-ren":"lorin-osterius","palace":"palas","illium":"illium","warnelker":"warnelker"};
