# Run: $PY scene.py <skill>/scripts [draft]   Screens are read from ./s/ (pf-d2.png 2880x1800 laptop, pf-m.png 1170x2532 phone, m0..m4.png further page screens)
import sys;sys.path.insert(0,sys.argv[1])
from kit3d import *
D='draft' in sys.argv
start();shadow_floor(0)
place(laptop('s/pf-d2.png',170,'#c9cacd'),(8.6,4.6,3),(0,0,-15),.72)
place(phone('s/pf-m.png'),(-13,-15.5,2.5),(0,0,14),1.08)
ambient('#ffffff',.7);light((-40,40,70),(0,0,0),12,560);light((30,-30,80),(0,0,0),50,130)
camera((0,-.01,190),(0,0,0),125)
shoot('C.png',transparent=True,samples=96,draft=D)
