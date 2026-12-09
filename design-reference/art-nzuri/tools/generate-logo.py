"""Generates the Art Nzuri logo SVGs in assets/logo/.
Run from the project root: pip install fonttools && python3 tools/generate-logo.py
The wordmark is outlined from TeX Gyre Pagella so the SVGs need no font."""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import os,sys
# Folder containing texgyrepagella-regular.otf (TeX Gyre Pagella, GUST Font License).
# Override with: TEXGYRE_DIR=/path/to/fonts python3 tools/generate-logo.py
D=os.environ.get('TEXGYRE_DIR','/usr/share/texmf/fonts/opentype/public/tex-gyre/')
reg=TTFont(D+'texgyrepagella-regular.otf')
def text(font,s,size,track,x0=0,base=0):
    gs=font.getGlyphSet();cm=font.getBestCmap();upm=font['head'].unitsPerEm;k=size/upm
    pen=SVGPathPen(gs);x=x0;hm=font['hmtx']
    for i,ch in enumerate(s):
        g=cm[ord(ch)]
        gs[g].draw(TransformPen(pen,(k,0,0,-k,x,base)))
        x+=hm[g][0]*k+(track*size if i<len(s)-1 else 0)
    return pen.getCommands(),x-x0
# emblem in 100x128 box
def emblem(gid,sep="#FFFFFF"):
    G=f'url(#{gid})'
    return f'''<g fill="none" stroke="{G}" stroke-linecap="round" stroke-linejoin="round">
<path d="M14 116V60C14 37 33 33 43 22C47.5 17 50 12 50 7C50 12 52.5 17 57 22C67 33 86 37 86 60V116" stroke-width="2.6"/>
<path d="M21 116V62C21 44 37 40 45.5 30.5C48.2 27.4 50 23.5 50 19.5C50 23.5 51.8 27.4 54.5 30.5C63 40 79 44 79 62V116" stroke-width="1"/>
</g><g stroke="#B8913F" stroke-linecap="round"><path d="M8 116.5H92" stroke-width="2.6"/><path d="M14 122.5H86" stroke-width="1"/></g>
<circle cx="50" cy="3.2" r="2.2" fill="{G}"/>
<g fill="{G}" stroke="{sep}" stroke-width=".9" stroke-linejoin="round">
<path d="M49 101C33 104.5 20 97 16.5 84.5C31 82 43.5 88.5 49 101Z"/>
<path d="M51 101C67 104.5 80 97 83.5 84.5C69 82 56.5 88.5 51 101Z"/>
<path d="M49.5 100C34 99 25.5 84.5 27 63C41.5 69.5 49 83 49.5 100Z"/>
<path d="M50.5 100C66 99 74.5 84.5 73 63C58.5 69.5 51 83 50.5 100Z"/>
<path d="M50 100C37 89.5 36 66 50 48C64 66 63 89.5 50 100Z"/>
</g>
<path d="M30 109Q50 103.5 70 109" fill="none" stroke="#B8913F" stroke-width="1.4" stroke-linecap="round"/>'''
def grad(gid):
    return f'<defs><linearGradient id="{gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9D08F"/><stop offset=".5" stop-color="#B8913F"/><stop offset="1" stop-color="#8C6A2A"/></linearGradient></defs>'
WM,ww=text(reg,'ART NZURI',36,.2)
SUB,sw=text(reg,'FINE INDIAN ART',9.6,.46)
def horizontal(gid='nzg',ink='currentColor',sep='#FFFFFF'):
    eh=68;s=eh/128;ew=100*s
    gap=20;lx=ew+gap;tx=lx+gap+1
    W=tx+max(ww,sw)+2;H=eh
    base=40  # wordmark baseline
    sub_y=59
    return W,H,f'''{grad(gid)}<g transform="scale({s:.4f})">{emblem(gid,sep)}</g><path d="M{lx} 8V{eh-4}" stroke="#B8913F" stroke-width="1"/><g fill="{ink}"><path transform="translate({tx} {base})" d="{WM}"/></g><g fill="url(#{gid})"><path transform="translate({tx+1} {sub_y})" d="{SUB}"/></g>'''
def stacked(gid='nzs',ink='currentColor',sep='#FFFFFF'):
    eh=120;s=eh/128;ew=100*s;W=max(ww,sw)+20;cx=W/2
    return W,eh+78,f'''{grad(gid)}<g transform="translate({cx-ew/2} 0) scale({s:.4f})">{emblem(gid,sep)}</g><g fill="{ink}"><path transform="translate({cx-ww/2} {eh+44})" d="{WM}"/></g><path d="M{cx-sw/2-34} {eh+65}H{cx-sw/2-10}M{cx+sw/2+10} {eh+65}H{cx+sw/2+34}" stroke="#B8913F" stroke-width="1"/><g fill="url(#{gid})"><path transform="translate({cx-sw/2} {eh+68.5})" d="{SUB}"/></g>'''
def svg(W,H,body,bg=None,pad=0):
    b=f'<rect x="{-pad}" y="{-pad}" width="{W+2*pad}" height="{H+2*pad}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {W+2*pad:.1f} {H+2*pad:.1f}" width="{(W+2*pad)*4:.0f}">{b}{body}</svg>'
import json
W,H,b=horizontal();open('assets/logo/art-nzuri-logo-horizontal.svg','w').write(svg(W,H,b.replace('currentColor','#2B1530'),'#FFFFFF',24))
open('assets/logo/art-nzuri-logo-horizontal-reverse.svg','w').write(svg(W,H,horizontal('nzr',sep='#2B1530')[2].replace('currentColor','#F5EDE6'),'#2B1530',24))
W2,H2,b2=stacked();open('assets/logo/art-nzuri-logo-stacked.svg','w').write(svg(W2,H2,b2.replace('currentColor','#2B1530'),'#FFFFFF',28))
open('assets/logo/art-nzuri-emblem.svg','w').write(svg(100,128,grad('nze')+emblem('nze'),None,6))
json.dump({'h':[W,H,horizontal('nzh',sep='var(--bg)')[2]],'f':[W,H,horizontal('nzf',sep='#1a0d1d')[2]],'s':[W2,H2,stacked('nzk')[2]],'e':grad('nzm')+emblem('nzm')},open('tools/logo-embed.json','w'))
print(W,H,W2,H2)
