import {h} from "./pc/ui.js";
// Profile pictures: a small square kept in the account, or the first letter of the name.
const ok=p=>typeof p==="string"&&/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(p);
const initial=n=>[...String(n||"?").trim()][0]?.toUpperCase()||"?";
export const face=(name,pic,cls="")=>`<i class="ac-dot${cls?" "+cls:""}" aria-hidden="true">${ok(pic)?`<img src="${pic}" alt="">`:h(initial(name))}</i>`;
/** Cuts the middle square out of a picture and makes it small enough to keep. */
export async function shrink(file){
  if(!file||!/^image\//.test(file.type)&&file.type)throw Error("Choose a picture.");if(file.size>3e7)throw Error("That picture is too big. Choose one under 30 MB.");
  const url=URL.createObjectURL(file),im=new Image;try{im.src=url;await im.decode().catch(()=>{throw Error("This browser can't open that kind of picture. Try a JPEG or PNG.")});
    const w=im.naturalWidth,t=im.naturalHeight,s=Math.min(w,t);if(!s)throw Error("That picture has no size. Try a JPEG or PNG.");
    for(const[n,q]of[[192,.86],[160,.8],[128,.75],[96,.7]]){const c=document.createElement("canvas");c.width=c.height=n;const x=c.getContext("2d");x.imageSmoothingQuality="high";
      for(const type of["image/webp","image/jpeg"]){if(type==="image/jpeg"){x.fillStyle="#142026";x.fillRect(0,0,n,n)}x.drawImage(im,(w-s)/2,(t-s)/2,s,s,0,0,n,n);const d=c.toDataURL(type,q);if(d.startsWith("data:"+type)&&d.length<=24000)return d}}
    throw Error("That picture couldn't be made small enough. Try another.")}finally{URL.revokeObjectURL(url)}}
