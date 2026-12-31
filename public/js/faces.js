// Where each face is in the party's art: centre and radius, in the picture's own pixels.
const FACE={callum:[380,484,150],nullbor:[442,335,146],gariel:[458,380,146],ivan:[467,371,134],theren:[752,172,172],warnelker:[597,186,190],"therens-owl":[224,208,224,"theren"]};
// Pixel art, which would only blur if it were smoothed, and the sky behind the owl where her circle runs past the picture.
const PIXEL=new Set(["theren","therens-owl"]),BACK={"therens-owl":"#5ce6ff"};
// Party members who are gone. Their portrait is drawn in grey.
export const LOST=new Set(["warnelker"]);
export const faces=new Map();
export function loadFaces(done){for(const h in FACE){if(faces.has(h)){done?.();continue}const i=new Image();i.onload=()=>{const[x,y,q]=FACE[h],c=document.createElement("canvas");c.width=c.height=192;const g=c.getContext("2d");g.imageSmoothingEnabled=!PIXEL.has(h);g.imageSmoothingQuality="high";g.beginPath();g.arc(96,96,96,0,7);g.clip();g.fillStyle=BACK[h]||"#16222b";g.fillRect(0,0,192,192);g.drawImage(i,x-q,y-q,2*q,2*q,0,0,192,192);if(LOST.has(h)){const p=g.getImageData(0,0,192,192),d=p.data;for(let k=0;k<d.length;k+=4){const v=(d[k]*.3+d[k+1]*.59+d[k+2]*.11)*.62;d[k]=v*.97;d[k+1]=v;d[k+2]=v*1.04}g.putImageData(p,0,0)}faces.set(h,c);done?.()};i.src=`/art/${LOST.has(h)?"npc/":""}${FACE[h][3]||h}.webp`}}
