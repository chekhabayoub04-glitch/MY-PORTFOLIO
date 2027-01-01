# Run: $PY scene.py <skill>/scripts [draft]   Screens are read from ./s/ (pf-d2.png 2880x1800 laptop, pf-m.png 1170x2532 phone, m0..m4.png further page screens)
import sys;sys.path.insert(0,sys.argv[1])
from kit3d import *
D='draft' in sys.argv;F=sys.argv[1]+'/../fonts/Lalezar-Regular.ttf'
start();silk('#2a2110',46,190,120,6,6,-14,.38,.25);studio('#0d0b06',400,.25)
gold=mat('#FFC21A',.27,.8,.4)
place(type3d('مواقع',F,35,gold,3,.3),(0,16,38.5),(0,-4,0));place(type3d('تبهر.',F,30,gold,3,.3),(-1,14,25.5),(0,-4,0))
place(laptop('s/pf-d2.png',110,'#9a9b9f'),(.5,-4,.05),(0,0,-16),.95)
ambient('#ffe9a8',.2);light((-45,-40,60),(0,10,24),22,320,'#fff2cf');light((55,0,40),(0,12,25),16,170,'#FFC23a');light((0,-60,22),(0,0,0),30,50);light((-55,25,40),(0,46,35),14,330,'#FFB400',40)
camera((0,-122,26),(0,0,23.6),78)
shoot('B.png',samples=96,draft=D)
