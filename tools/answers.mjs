// Questions settled in the first sessions: [question, session that asked, answer, settled fully]
export const A={
1:[
["Why did the pirates bomb the Olde Shield Inn?",1,"As a distraction. Warnelker admitted the Drunken Barnacle set off the blast so a second crew could raid a hidden vault and steal the Crown of Many Kings.",true],
["How does the last chamber of the vault open?",1,"With devotion to the Holy Empire of Eries. Ivan prayed to the empire itself, and the inner chamber opened.",true]],
30:[
["What brought the party to Sertoq?",30,"A magical blizzard, set off by unstable magic when Ilarion's chalice shattered. Ivan confirmed this with an Arcana check. Whether Sertoq was chosen on purpose is still unknown.",true],
["Why was the party being held?",30,"High Harpooner Aklaq Nip had recently died. Aput said tribal law keeps outsiders detained until the whale hunt ends and a new High Harpooner is elected. Siku got the party released under supervision.",true]],
33:[
["Who did Ivan meet in his vision?",33,"Not a god. By Ivan's account it was Ilarion the Frost-Borne, the human founder of his religion, who said pieces of history were wiped on purpose.",true],
["Who is Gariel's patron?",33,"Gariel named Heliris, the Lord of Chains, who he says has taken an interest in the Qin dynasty. He insists Heliris is not his patron and is leeching off his power. That is Gariel's claim only.",false]],
34:[
["What does Karthic want? Is it a trap?",33,"He says he wants information more than he wants Callum, because he thinks Callum holds clues to several mysteries. He swore not to use what Callum said as an excuse to capture him. Gariel judged that he seemed sincere, but Karthic also hinted at force if Callum refuses.",true],
["Who is behind the posters, and why would Gariel's father be involved when he knows Callum travels with Gariel?",33,"Karthic spoke of them as Keon's posters. Why Gariel's father would be involved is still unknown.",false],
["Why did Callum run away from the Divine Concord?",34,"Callum said he lost trust in Keon and his other mentors after finding out they were lying to him. He did not say what the lie was about.",true],
["Will Keon find the party in the next few days?",34,"Karthic says no, not without help, \"if I'm being realistic\".",true],
["Does Karthic know who the Spark is?",34,"He says no. Callum and Gariel were both confident he was telling the truth.",true],
["Is the Divine Concord behind the recent rise in overthrown leaders?",34,"Karthic says no to the increase. He first said \"yes and no\", and never explained that.",false],
["Does Karthic know what causes the purple undeath?",34,"He says he does. Nobody asked him what it is.",true],
["Is finding Lethe possible for people like the party?",34,"\"In my opinion, no,\" said Karthic.",true],
["Does the legend of Lethe have anything to do with the red storm?",34,"Professor Meng says it has nothing to do with it.",true]],
35:[
["Who asked Meng to look into Lethe? What is her private work? What was she sewing?",34,"She came as a favour, after \"a certain prophet's letter\". Her private work is on the Strife Campaign and the people missing from it. The sewing is embroidery, but she hasn't said what of.",false],
["Where did Theren's owl go?",34,"She's back at work, and she's called Palladia. She followed one of the whisperers home across the rooftops of Sertoq.",true],
["Will the party join the whale hunt or try to leave Nip? Will they take Karthic's help?",34,"They took his help: Karthic sent Gariel home. The others sail at dawn with Professor Meng to look for Lethe, and no longer need the hunt as an excuse.",true],
["Gariel's wedding is still waiting.",34,"Gariel is back in Honata for it. The others are still in Nip.",true],
["Has anyone heard of the Spark apart from the journal's writer?",35,"Professor Meng has. She denied it at first, but her hand slipped. She found the name missing from every place it should have been.",true],
["When was the melted watch diary written?",35,"Meng dates it to about CI 196, during the Strife Campaign, from its line about The Determination.",true]]};
export const answers=n=>A[n].map(([q,asked,a,full])=>({q,asked,a,full}));
