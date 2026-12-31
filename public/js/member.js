// People on the member list don't type the passphrase: their sign-in stands in for it. The server decides who they are.
// This only fills in and hides the boxes, so changing it in the browser gains nothing.
const MARK="signed-in",KEY="scribe-key",FLAG="member",BOX="#key,#dkey,#pc-ho-key,.board input[name=k]",root=document.documentElement;
const safe=f=>{try{return f()}catch{return null}};
const fill=()=>{if(!root.classList.contains(FLAG))return;safe(()=>sessionStorage.setItem(KEY,MARK));document.querySelectorAll(BOX).forEach(i=>{i.value=MARK})};
export function member(on){root.classList.toggle(FLAG,on);safe(()=>on?localStorage.setItem(FLAG,"1"):localStorage.removeItem(FLAG));if(on)return fill();
  if(safe(()=>sessionStorage.getItem(KEY))===MARK)safe(()=>sessionStorage.removeItem(KEY));document.querySelectorAll(BOX).forEach(i=>{if(i.value===MARK)i.value=""})}
if(safe(()=>localStorage.getItem(FLAG)))member(true);
for(const t of["click","submit","keydown"])document.addEventListener(t,fill,true);
