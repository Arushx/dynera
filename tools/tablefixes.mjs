// Corrections and additions from the table: the fix log of December 29, 2026, and what Gariel's necklace does.
const P="*(From the table)*",R=[["Mysnia Lokelani"],["Bronya Calandri"],["Derris DeBois"],["Polyhymnia Kalena"],["Opal d'Avre"]].map(x=>x[0]);
const C="Divine Concord",L="IA's list of artifacts",out=["Mourn Song","Lexicon of Names","Mantis Blade"];
export const table=[
{name:"Xueyi",cat:"nature",aliases:["Meng's bird"],add:`Huai Lu Meng's bird. ${P}`,links:[["Xueyi","Huai Lu Meng","is the bird of"]]},
{name:"Necklace of the Tides",cat:"items",aliases:["The Necklace of the Tides","Necklace of Tides","Gariel's necklace","Gariel's Necklace of the Tides"],add:`Gariel's necklace, which gives him the whale song.

- Given to Gariel during the fight with Aquila. ${P}
- It is how he does the whale song, the telepathy the party talks through. ${P}
- Used with the Fervent Worshipper's Journal, it brought back a new page: the melted watch diary. *(From the table; Session 33)*
- He took it off when Ivan asked him to name his patron. *(Session 33)*`,links:[["Gariel Qin","Necklace of the Tides","wears"],["Necklace of the Tides","Whale song","gives Gariel the"],["Necklace of the Tides","Fervent Worshipper's Journal","restored a page of"],["Necklace of the Tides","The melted watch diary","brought back"]]},
{name:"Whale song",cat:"cosmos",id:"whale-song",aliases:["The whale song"],add:`Gariel's telepathy, which he gets from the Necklace of the Tides.

- Works like a group chat, and lasts a minute at a time. *(Session 34)*
- He used it to reach the presence inside Callum, which shielded its thoughts and scattered his. *(Session 33)*`,links:[["Gariel Qin","Whale song","speaks by"]]},
{name:"Fervent Worshipper's Journal",aliases:[],add:`- The newest page to come back is the melted watch diary, restored with Gariel's Necklace of the Tides. ${P}`,links:[["The melted watch diary","Fervent Worshipper's Journal","is a page of"]]},
{name:C,aliases:["The Concord"],add:"",links:[["Callum Io'Kina",C,"comes from"],["Keon Io'Kina",C,"is a Resonant of"],["Karthic Ferreira",C,"is a Resonant of"],...R.map(n=>[n,C,"is a Resonant of"]),["Aloian Sanctum",C,"is a sanctum of"]]},
{name:L,aliases:[],add:"",links:["Mourn Song","Solari Focal","Lexicon of Names","Crown of Many Kings","Veridion's Reach","Golden Thread of Aradine","World-Mapper's Compass","Bell of the Final Toll","Mantis Blade","Cinder Scourge"].map(a=>[L,a,out.includes(a)?"has crossed out":"names"])}];
