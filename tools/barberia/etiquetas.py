"""Etiquetas de los envases de Contrapelo (paso 1 de 2). Uso: python tools/barberia/etiquetas.py
Necesita Pillow y fonttools[woff], y storefront/node_modules (de ahí salen las letras)."""
import os
AQUI=os.path.dirname(os.path.abspath(__file__)); os.chdir(AQUI); os.makedirs('c',exist_ok=True); os.makedirs('f',exist_ok=True)
F='../../storefront/node_modules/@fontsource/'
from fontTools.ttLib import TTFont
from PIL import Image,ImageDraw,ImageFont
for s,d in((F+'libre-caslon-display/files/libre-caslon-display-latin-400-normal.woff2','C'),(F+'instrument-sans/files/instrument-sans-latin-500-normal.woff2','I')):
    f=TTFont(s);f.flavor=None;f.save(f'f/{d}.ttf')
C=lambda s:ImageFont.truetype('f/C.ttf',s); I=lambda s:ImageFont.truetype('f/I.ttf',s)
W=(246,242,234);D=(48,8,16)
def fit(F,t,s,w):
    while F(s).getlength(t)>w: s-=2
    return F(s)
def side(n,w,h,name,sub,size):
    im=Image.new('RGB',(w,h),W);d=ImageDraw.Draw(im);m=int(w*.12)
    d.text((w/2,h*.17),'Contrapelo',font=C(int(w*.095)),fill=D,anchor='mm'); d.line([m,h*.27,w-m,h*.27],fill=D,width=3)
    d.text((w/2,h*.52),name,font=fit(C,name,int(w*.21),w*.74),fill=D,anchor='mm')
    d.line([m,h*.76,w-m,h*.76],fill=D,width=3); d.text((m,h*.86),sub,font=I(int(w*.05)),fill=D,anchor='lm'); d.text((w-m,h*.86),size,font=I(int(w*.05)),fill=D,anchor='rm'); im.save(f'c/l_{n}.png')
side('champu',1000,1150,'Champú','Uso diario','250 ml');side('polvos',900,1000,'Polvos','Textura','20 g');side('aceite',900,900,'Aceite','Para barba','30 ml')
def tira(n,name,sub,size):
    w,h=2200,300;im=Image.new('RGB',(w,h),W);d=ImageDraw.Draw(im); d.text((w/2,h*.5),name,font=C(170),fill=D,anchor='mm'); d.text((330,h*.5),sub,font=I(60),fill=D,anchor='mm'); d.text((w-330,h*.5),size,font=I(60),fill=D,anchor='mm'); im.save(f'c/l_{n}.png')
tira('cera','Cera mate','Fijación fuerte','100 ml');tira('balsamo','Bálsamo','Para barba','60 ml')
def top(n,name,sub):
    im=Image.new('RGB',(1000,1000),W);d=ImageDraw.Draw(im);d.ellipse([40,40,960,960],outline=D,width=4)
    d.text((500,285),'Contrapelo',font=C(84),fill=D,anchor='mm');d.text((500,490),name,font=fit(C,name,230,720),fill=D,anchor='mm');d.text((500,690),sub,font=I(46),fill=D,anchor='mm');im.save(f'c/t_{n}.png')
top('cera','Cera mate','Fijación fuerte, 100 ml');top('balsamo','Bálsamo','Para barba, 60 ml')
