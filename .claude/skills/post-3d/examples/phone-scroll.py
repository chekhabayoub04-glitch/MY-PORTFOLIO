# Run: $PY scene.py <skill>/scripts [draft]   Screens are read from ./s/ (pf-d2.png 2880x1800 laptop, pf-m.png 1170x2532 phone, m0..m4.png further page screens)
import sys;sys.path.insert(0,sys.argv[1])
from kit3d import *
from PIL import Image
D='draft' in sys.argv
start();studio('#FFC800',80,.6)
W=7.1;path=scroll_path(15.7,5.6,7.5,11,1.9,1.6,y=-.9);L=length(path)
T=[Image.open('s/'+n+'.png').convert('RGB') for n in('pf-m','m0','m1','m2','m3','m4')];H=int(1170*L/W);S=Image.new('RGB',(1170,H));y=i=0
while y<H:S.paste(T[i%6],(0,y));y+=T[i%6].height;i+=1
print('strip',L,H,i);S.save('s/strip.png')
g=group([place(phone(None,'#2a2a2c'),(0,0,8.1),(90,0,0)),strip('s/strip.png',W,path,glow=.6)[0]]);place(g,(5.3,4,.05),(0,0,-27))
ambient('#fff1c0',.5);light((-35,-35,45),(4,0,6),22,300);light((45,-10,30),(4,0,8),14,90,'#fff0c0')
camera((-3,-80,19),(-.6,0,10.6),92)
shoot('A.png',samples=96,draft=D)
