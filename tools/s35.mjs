// Codex changes from Session 35 (added December 30, 2026), and ties for entries that had none.
const S="*(Session 35)*",G="Gariel Qin",C="Callum Io'Kina",I="Ivan Myrkov",M="Huai Lu Meng",J="Fervent Worshipper's Journal",SC="The Strife Campaign";
const fig=(name,add,links=[])=>({name,cat:"people",aliases:[],add:`${add}\n- Named by Meng: she can prove this person existed, but not who they were. ${S}`,links:[[name,SC,"took part in"],[M,name,"is trying to name"],...links]});
export const s35=[
{name:"The tree of flesh",cat:"cosmos",aliases:["tree of flesh","tree made of flesh"],add:`An enormous tree made of flesh, which pulled Gariel off course as Karthic sent him home. Only Gariel saw it.

- Its bark is layers of taut flesh, with eyes in the grooves that weep something like an oil slick. ${S}
- Its knot is an anguished face, its branches are limbs, and its leaves are hands, fingers and half-jaws. ${S}
- Thousands of fragmented voices reached for his mind, and every eye turned to him. Then he was yanked back, and landed in Honata. ${S}`,links:[["The tree of flesh",G,"pulled in"]]},
{name:"A dead whale is no crown",cat:"texts",aliases:["the dead whale slogan"],add:`A slogan being spread around Sertoq, in black squid ink.

- First seen on a burned-out building in an alley, above the words "The sea chooses". *(Session 30)*
- Whispered in an alley between two people, who each put two fingers over their heart and split up. ${S}
- Written on a board in the home of one of them. ${S}
- The ink matches the banner on Kalla's stall. ${S}`,links:[["A dead whale is no crown","Kalla","is written in the same ink as the banner of"],["Theren's owl","A dead whale is no crown","found the home of someone spreading"],["A dead whale is no crown","Sertoq","is being spread in"]]},
{name:"Kalla",cat:"people",aliases:[],add:`A whale hunter of Nip, said to be the richest man in the country.

- On the betting board for the hunt at 5 to 2. *(Session 34)*
- His new stall in the centre of Sertoq's market gives food away, most generously to the poor. He wasn't there himself. ${S}
- His workers have blackened fingers, and all of them are new to the city. ${S}

> We always remember to keep Kalla in our hearts, as he's kept us in his.
> (One of his servers)

- Callum could tell that the server's praise was rehearsed, and that he didn't believe it. ${S}`,links:[["Kalla","Nip Tribe","is a hunter from"],["Kalla","The Nip whale hunt","is entered in"],["Nullbor","Kalla","asked questions at the stall of"],[C,"Kalla","was given chowder at the stall of"]]},
{name:"Sertoq",cat:"places",aliases:["Sertok"],add:`A city in Nip, where the party has been stranded since the blizzard.

- Its large market square was cleared for the festival before the whale hunt. *(Session 34)*
- Professor Meng rents a one-room home past the market. ${S}`,links:[["Sertoq","Nip Tribe","is a city in"]]},
{name:SC,cat:"history",aliases:["Strife Campaign"],add:`The campaign that Sotare Liviticus led at the end of the Century of Iron. Meng came across the Spark while researching it for her doctorate.

- A diary page dated by Meng to about CI 196 was written during it. ${S}
- Gariel's necklace, Ivan's staff and Callum's gambit all seem tied to people who took part in it. ${S}
- Meng has found at least five of its people missing from the record, and thinks there were twelve. ${S}`,links:[["Aon IV",SC,"led"],[M,SC,"is an authority on"],["Necklace of the Tides",SC,"seems tied to someone from"],["Staff of Ilarion",SC,"seems tied to someone from"],["Gambit of Walfermarkonen",SC,"seems tied to someone from"],["The melted watch diary",SC,"was written during"]]},
{name:"The protocol",cat:"cosmos",aliases:["the protocol"],add:`A force that keeps people from learning about the Spark and the others who were erased.

- Ilarion told Ivan of it. ${S}
- Meng has trouble even speaking about these subjects. She had the party say everything twice, and checked it against her notes to see whether her memory was being changed. ${S}

> Either they have decided to let us go, or are choosing to alter this thread at a later date.
> (Huai Lu Meng)

- She believes it is sentient. ${S}`,links:[["Ilarion","The protocol","warned Ivan about"],["The protocol","The Spark","hides"],[M,"The protocol","takes precautions against"]]},
fig("The Weaver",`A native of Zahilsia in a position of power, who settled disputes, made alliances and connected the unconnected. The heart of the operation.\n\n- Meng says she is very close to a name. ${S}`,[["The Weaver","Chiefdom of Zahilsia","is a native of"]]),
fig("The Erudite",`An educated person, potentially fey, from Eph or southern Viazhechia.\n\n- Recognisable by a purple ink. Meng has found one lecture manuscript, from Eph, on different types of divine transfer. ${S}`,[["The Erudite","Republic of Eph","may come from"]]),
fig("The Seer",`A prophet known for oracles about death, and about avoiding it.\n`),
fig("The Tactician",`An impeccable strategist, inferred from what was left on the battlefields.\n\n- The one Meng is least confident about. ${S}\n- The party suggested Jiangxi Leo. Meng had ruled him out, since he died long before the campaign, but dates can be altered. ${S}`,[["Jiangxi Leo","The Tactician","may have been"]]),
fig("The Ruler",`A royal from the region of Ehringenia, who provided more supplies than any one person should have been able to.\n\n- Meng matched this figure with Callum's gambit, and perhaps with the last Queen of Walfermarkin. ${S}`,[["The Ruler","Kingdom of Ehringenia","came from the region of"],["Gambit of Walfermarkonen","The Ruler","matches"],["The last Queen of Walfermarkin","The Ruler","may have been"]]),
{name:"The altered letter",cat:"texts",aliases:["the letter to the Prophet"],add:`A small, worn, water-damaged letter thanking the Prophet, found by one of Meng's assistants among the records of Zahilsia's government house.

- Calls some information interesting, and mentions connections in the region of Qapum. ${S}
- The words "the Prophet" are in a different ink. A real name used to be there. ${S}
- Meng calls it the most advanced physical alteration she has seen, almost as if it was changed while it was being written. She suggests scrying on whoever wrote it. ${S}`,links:[["The altered letter","The Prophet","was written to"],[M,"The altered letter","is studying"],["The altered letter","Chiefdom of Zahilsia","was found in"]]},
{name:"The calligrapher's error",cat:"texts",aliases:["the lost shipping lane","calligrapher's error"],add:`A shipping lane in records from the late Age of Gold to the start of the Century of Iron. It runs through a part of Kingmoroughia that never had any significant civilisation.

- Most people put it down to a calligrapher's error. Meng thinks it may lead to Lethe. ${S}
- She and the party mean to sail there at dawn. ${S}`,links:[["The calligrapher's error","Kingmoroughia","passes through"],["The calligrapher's error","Lethe","may lead to"],[M,"The calligrapher's error","means to follow"]]},
{name:M,aliases:["Professor Meng"],add:`### From the sessions

- Came to Nip as a favour, after a certain prophet's letter, to look into the legend of Lethe. *(Session 34; Session 35)*
- Grows tea trees by whispering to the seeds, and brewed each guest a different tea. One of her five cups was already upside down, for Gariel. ${S}
- Takes notes with a pen that writes by itself, keeps copies in a slit in the air, and wears her embroidery needles in her hair. ${S}
- Her hand slipped at the Spark's name. ${S}
- Agreed to work with the party, and to sail with them at dawn. ${S}`,links:[[M,"Lethe","is searching for"],[M,"The Spark","has been researching"],[M,I,"has read the thesis of"],[M,J,"read"]]},
{name:"Xueyi",aliases:[],add:`- A small chickadee, and a very helpful assistant over the years. ${S}
- Flew off with a letter to Madam Locke, in a red velvet envelope. ${S}`,links:[["Xueyi","Madam Locke","carried a letter to"]]},
{name:"The Spark",aliases:[],add:`- Karthic says he doesn't know who it is. *(Session 34)*
- Meng found the name mysteriously missing from every place it should have been. ${S}
- The journal credits the Spark with the line "Losses are constant on this path we walk where life itself has little value". ${S}`,links:[["The Spark",SC,"was erased from the history of"]]},
{name:"The Prophet",aliases:[],add:`- The name isn't real. In Meng's letter somebody wrote "the Prophet" over another name, in different ink. ${S}`,links:[]},
{name:"The Determination",aliases:[],add:`- Meng says it died in about CI 196, a week before Eternity was slain by the Deliverer in local legend. ${S}`,links:[["The Determination","The melted watch diary","fell four days before"],["The Determination",SC,"fell during"]]},
{name:"The melted watch diary",aliases:[],add:`- Its first line let Meng date it to about CI 196. ${S}`,links:[]},
{name:J,aliases:[],add:`- From the slant of the writing, Meng thinks whoever wrote it had shorter fingers: a half-elf. ${S}`,links:[]},
{name:"The twelve faces",aliases:[],add:`- Meng keeps arriving at the number twelve too, and thinks Ilarion was one of them. ${S}`,links:[["The twelve faces",J,"are written in"],["Jiangxi Leo","The twelve faces","invoked Tactic, one of"],["Ilarion","The twelve faces","was probably one of"],["Aquila","The twelve faces","is hunting"]]},
{name:"Lethe",aliases:[],add:`- Gariel's friends made it their priority once he had gone home. Meng is looking for it too. *(Session 34; Session 35)*`,links:[["Nullbor","Lethe","may come from"],["Lethe","Kingmoroughia","is thought to be near"]]},
{name:"Karthic Ferreira",aliases:[],add:`- Sent Gariel home to Honata with a spoken spell, in return for what he had learned. ${S}`,links:[["Karthic Ferreira",G,"sent home"]]},
{name:G,aliases:[],add:`### Going home

- Karthic sent him back to Honata for the wedding. He left the party his notes, and means to regroup in about two weeks. ${S}`,links:[]},
{name:"Theren's owl",aliases:["Palladia","Hedwig"],add:`- She's called Palladia. *(From the table; Session 35)*
- Followed one of the whisperers across the joined rooftops of Sertoq, and found the slogan on a board in his house. ${S}`,links:[]},
{name:"Deduce Brightmeer",aliases:["Deduce"],add:"",links:[["Deduce Brightmeer",I,"was a student of"],["Deduce Brightmeer","The Chosen of Iatoc","left"],["Deduce Brightmeer","Aquila","was sent a message by"],["Deduce Brightmeer","The Palasayde","burst out of"],["Deduce Brightmeer","Honata","teleported the party to"],["Deduce Brightmeer","The Holy Augury","told the party about"]]},
{name:"Abolethus Maal",aliases:[],add:"",links:[["Abolethus Maal","Heliris","is the right hand of"],["Abolethus Maal","Abolethus Maal's shop","runs"],["Abolethus Maal",G,"told of his favour with Heliris"],["Abolethus Maal's shop","Agratospon","is in"]]},
{name:"Capitan Cors",aliases:[],add:"",links:[["Capitan Cors","The Chosen of Iatoc","is a raider captain of"],["Capitan Cors","The Palasayde","led the attack on"],["Thibaut","Capitan Cors","sailed with"],["Lachlann","Capitan Cors","sailed with"],["Thibaut","Lachlann","killed"]]},
{name:"Christa",aliases:[],add:"",links:[["Christa","Aberdvari","went missing from"],["Christa","The Party","was found turned to stone at"]]},
{name:"Johnathan",aliases:[],add:"",links:[["Johnathan","Johnathan's Magic Shop","runs"],["Johnathan","The Palasayde","is an agent of"]]},
{name:"Tenji",aliases:[],add:"",links:[["Tenji",G,"is the familiar of"],["Tenji","Tatsudan sun bear","takes the form of a"]]},
{name:"The fervent worshipper",aliases:[],add:"",links:[["The fervent worshipper",J,"wrote"],["The fervent worshipper","The Chosen of Iatoc","joined"],["Rendl","The fervent worshipper","was the son of"],["Brother Aldric","The fervent worshipper","gave the journal to"],["Brother Aldric","The Chosen of Iatoc","belongs to"]]},
{name:"Callum's companion",aliases:[],add:"",links:[["Callum's companion",C,"lives inside"]]},
{name:"Jiangxi Leo",aliases:[],add:"",links:[["Jiangxi Leo","Mantis Blade","is tied in legend to the"],["Jiangxi Leo","Principality of Tatsuda","fought for"],["Jiangxi Leo","The Manoeuvre of Putumn","orchestrated"]]},
{name:"Nakan Dirrios",aliases:[],add:"",links:[["Nakan Dirrios","The Palasayde","keeps a shop in"]]},
{name:"Sir Reginald",aliases:[],add:"",links:[["Sir Reginald","The Palasayde","guides visitors to"]]},
{name:"Leyland Hidok",aliases:[],add:"",links:[["Leyland Hidok","Cibren Zith","is the right hand man of"]]},
{name:"Ken Sato",aliases:[],add:"",links:[["Ken Sato",G,"studied alongside"],["Ken Sato","The Onyx Assembly","was promised a place in"]]},
{name:"The Roundtable",aliases:[],add:"",links:[["Saliba","The Roundtable","owns"],["The Roundtable","Agratospon","is in"],["The Roundtable","Way of the Veiled Cup","is a sect house of"],["The Elder","Saliba","gave the petrified bowl to"],["Saliba","The petrified bowl","was protecting"]]},
{name:"Iuliacorum",aliases:[],add:"",links:[["Iuliacorum","The Palasayde","lies below"]]},
{name:"The Shattering",aliases:[],add:"",links:[["The Shattering","Hellandviland","broke over"],["The Shattering","Purple mist","came with"],["The Chosen of Iatoc","The Shattering","brought about"],["The nail","The Shattering","was part of"]]},
{name:"The King's Vault",aliases:[],add:"",links:[["Crown of Many Kings","The King's Vault","was hidden in"],["The King's Vault","Holy Empire of Eries","opens to the faithful of"],["The unseen applauder","The King's Vault","was heard in"]]},
{name:"The murder axe",aliases:[],add:"",links:[["The murder axe",I,"came to, out of a memory,"],["Aquila","The murder axe","killed Ivan's father with"]]},
{name:"The photograph of The Finality",aliases:[],add:"",links:[["Madam Locke","The photograph of The Finality","made"]]},
{name:"The last Queen of Walfermarkin",aliases:[],add:"",links:[["The last Queen of Walfermarkin","House of Walfermarkonen","was the last of"]]}
];
