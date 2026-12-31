# Draws the shared window frame, and sets Theren's pixel art inside it. python3 tools/frames.py
from PIL import Image,ImageChops,ImageDraw
W,H=900,1400;STONE=(165,148,126);LINE=(62,49,36)
def arch(b):
    k=3;m=Image.new('L',(W*k,H*k),0);d=ImageDraw.Draw(m);cx,cy,R=448.5*k,415.5*k,(373.5-b)*k;x0,x1,y1=(157+b)*k,(740.5-b)*k,(1339.5-b)*k
    d.ellipse((cx-R,cy-R,cx+R,cy+R),fill=255);d.rectangle((0,0,x0-1,H*k),fill=0);d.rectangle((x1,0,W*k,H*k),fill=0);d.rectangle((0,300*k,W*k,H*k),fill=0);d.rectangle((x0,(182+b*.45)*k,x1-1,y1-1),fill=255);return m.resize((W,H),Image.LANCZOS)
def frame():
    f=Image.new('RGBA',(W,H),(0,0,0,0))
    for b,c in((0,LINE),(3,STONE),(20,LINE)):f.paste(c+(255,),(0,0),arch(b)) if b else f.paste(c+(255,),(0,0,W,H),arch(b))
    f.putalpha(ImageChops.subtract(arch(0),arch(23)));return f
fr=frame();fr.save('public/art/frame.webp',quality=90)
src=Image.open('public/art/theren.webp').convert('RGB').resize((32,32),0)
SKY,LEAF,TRUNK,CLOUD=(90,230,255),(0,106,50),(61,36,0),(225,236,255)
up,down=39,3;g=Image.new('RGB',(32,32+up+down),SKY);g.paste(src,(0,up));p=g.putpixel
for y in range(up):  # the tree he and the owl share carries on upwards
    for x in range(3 if y%7 not in(2,3) else 4):p((x,y),TRUNK)
def blob(rows,y0,c):
    for j,(a,b) in enumerate(rows):
        for x in range(max(0,a),min(32,b)):p((x,y0+j),c)
blob([(3,9),(0,13),(0,16),(0,19),(0,18),(0,20),(0,17),(1,12),(4,8)],0,LEAF)
blob([(5,10),(3,14),(2,15),(4,12)],15,LEAF);blob([(6,13),(4,17),(5,18),(7,16)],up-4,LEAF)
for y in range(8,up-4):
    for x in range(1,3):p((x,y),TRUNK)
blob([(22,27),(20,30),(19,31)],11,CLOUD);blob([(12,16),(10,18)],23,CLOUD);blob([(25,29),(24,32)],27,CLOUD)
for y in range(32+up,32+up+down):
    for x in range(32):p((x,y),LEAF)
x0,x1,y1=180,717,1317;c=(x1-x0)/32;big=g.resize((x1-x0,round(g.height*c)),0);print('rows',g.height,'height',big.height,'space',y1-65)
im=Image.new('RGB',(W,H),SKY);im.paste(big,(x0,y1-big.height));out=im.convert('RGBA');out.putalpha(arch(12));out.alpha_composite(fr);out.save('public/art/theren-window.webp',quality=92)
