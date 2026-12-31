// node tools/stats-test.mjs : checks that joining results never loses or double counts anything.
import assert from "node:assert/strict";
const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v))};let saved=0;globalThis.window={dispatchEvent:e=>{if(e.type==="game-saved")saved++}};
const {mergeStats:M,allStats,putStats,record,tally,store,today,history}=await import("../public/js/games.js");
const T=today(),eq=assert.deepEqual,H=(g,o)=>({"game-history":{[g]:o}});
// bad data
for(const x of[null,undefined,5,"x",[],{"game-history":[1]},{"game-history":{mini:{x:1,[T]:null}}},{"dynerle-log":{played:"<b>",dist:7,last:1e9}},{"mini-day":{day:T,in:"no"}},{"strings-day":{day:T,tries:[[1]],order:3}},{"dive-lore-day":{day:T}}]){M(x,x);M(x,{});M({},x)}
// old totals only, no days
const A={"dynerle-log":{played:10,won:8,streak:3,best:5,last:T-1,dist:[0,1,3,2,1,1]},"mini-log":{played:4,won:4,streak:1,best:2,last:T-1,fast:50}},B={"dynerle-log":{played:4,won:4,streak:4,best:4,last:T-3,dist:[1,1,1,1,0,0]},"dive-lore-log":{played:2,best:300,streak:2,last:T}};
let m=M(A,B);eq(m["dynerle-log"].played,10);eq(m["dynerle-log"].won,8);eq(m["dynerle-log"].dist,[0,1,3,2,1,1]);eq(m["dynerle-log"].streak,6);eq(m["dynerle-log"].best,6);eq(m["mini-log"].fast,50);eq(m["dive-lore-log"].best,300);
eq(M(m,m),m);eq(M(m,A),m);eq(M(m,B),m);eq(M(B,A),m);
// different days on two devices add up, the same day counts once
const L=(n,last,streak)=>({played:n,won:n,streak,best:streak,last,dist:[0,0,n,0,0,0]}),W={won:true,n:3,hint:0,hard:false};
const C={...H("dynerle",{[T-1]:W,[T]:W}),"dynerle-log":L(2,T,2)},D={...H("dynerle",{[T-3]:W,[T-2]:W,[T]:{...W,n:5}}),"dynerle-log":{...L(3,T,1),best:2,dist:[0,0,2,0,1,0]}};
m=M(C,D);eq(m["dynerle-log"],{played:4,won:4,streak:4,last:T,best:4,dist:[0,0,4,0,0,0]});eq(M(m,D),m);eq(M(D,C),m);
// a loss ends the streak but not the best one
m=M({...H("strings",{[T]:{won:false,miss:4}}),"strings-log":{played:6,won:5,streak:0,best:5,last:T,clean:2}},{});eq(m["strings-log"],{played:6,won:5,streak:0,last:T,best:5,clean:2});
// a day the other log had counted, without keeping the day itself, isn't counted twice
m=M({"dynerle-log":L(3,T-1,3)},{...H("dynerle",{[T-1]:W}),"dynerle-log":L(1,T-1,1)});eq(m["dynerle-log"].played,3);
// games in progress: the further one, but a finished one always wins
const o="abcdefghijklmnop".split(""),day=(rows)=>({"dynerle-day":{day:T,rows,hint:0,hard:false}});
eq(M(day(["crown"]),day(["crown","vault"]))["dynerle-day"].rows.length,2);m=M({...day(["crown"]),"dynerle-log":L(1,T,1)},day(["storm","vault"]));eq(m["dynerle-day"].rows,["crown"]);eq(m["game-history"].dynerle[T].n,1);
eq(M({"mini-day":{day:T-1,in:{},secs:5,done:true}},{"mini-day":{day:T,in:{0:"A"},secs:2}})["mini-day"].day,T);
// random: order doesn't matter, repeats change nothing, nothing shrinks
let seed=7;const R=n=>(seed=seed*48271%2147483647)%n;
const play=()=>{mem.clear();for(let d=T-R(500)-5;d<=T;d++){if(R(4)){const won=R(5)>0,n=won?1+R(6):6;tally("dynerle-log",d,won,s=>{s.dist??=[0,0,0,0,0,0];if(won)s.dist[n-1]++});if(R(9)||d>T-40)record("dynerle",d,{won,n,hint:0,hard:false})}if(R(3)){const secs=20+R(200);tally("mini-log",d,true,s=>s.fast=Math.min(s.fast||1/0,secs));record("mini",d,{secs,help:false})}}return structuredClone(allStats())};
for(let i=0;i<60;i++){const a=play(),b=play(),m=M(a,b);eq(M(b,a),m);eq(M(m,a),m);eq(M(m,b),m);eq(M(m,m),m);eq(M(a,{}),M(a,a));for(const k of["dynerle-log","mini-log"])for(const f of["played","won","best"])assert(m[k][f]>=Math.max(a[k][f],b[k][f]),k+f);if(a["mini-log"].last===b["mini-log"].last)assert(m["mini-log"].streak>=Math.max(a["mini-log"].streak,b["mini-log"].streak));assert(m["mini-log"].won<=m["mini-log"].played);assert(Object.keys(m["game-history"].mini).length<=400);
  for(const k of["dynerle-log","mini-log"])for(const f of["played","won","streak","best","last"])eq(M(a,{})[k][f],a[k][f],k+" alone "+f)}
// saving, filling in today, and writing back
mem.clear();saved=0;store.set("strings-day",{day:T,tries:[o.slice(0,4),o.slice(4,8),o.slice(8,12),["a","b","c","e"],o.slice(12)],order:o});store.set("strings-log",{played:3,won:3,streak:2,best:2,last:T,clean:1});eq(history().strings[T],{won:true,miss:1});eq(saved,0);
record("dive",T,{score:410});record("dive",T,{score:500});eq(saved,1);eq(history().dive[T].score,410);const was=allStats();putStats(M(was,{}));putStats("junk");eq(allStats()["strings-log"],{played:3,won:3,streak:2,last:T,best:2,clean:1});eq(allStats()["strings-day"].tries.length,5);
console.log("All results checks passed.");
