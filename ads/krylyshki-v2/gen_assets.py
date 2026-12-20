# Генерирует SVG-ассеты: ведро с крылышками, крылышки на столе, соусы, петрушка.
import math, random, os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets')

WING_DEFS = '''
<filter id="crust" x="-15%" y="-15%" width="130%" height="130%">
  <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="11" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="11" xChannelSelector="R" yChannelSelector="G" result="bumpy"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="4" seed="4" result="n2"/>
  <feDiffuseLighting in="n2" surfaceScale="4.2" diffuseConstant="1.05" lighting-color="#ffe6bf" result="light">
    <feDistantLight azimuth="225" elevation="52"/>
  </feDiffuseLighting>
  <feComposite in="light" in2="bumpy" operator="arithmetic" k1="1.08" k2="0" k3="0" k4="0" result="lit"/>
  <feComposite in="lit" in2="bumpy" operator="in" result="crust"/>
  <feGaussianBlur in="bumpy" stdDeviation="7" result="soft"/>
  <feOffset in="soft" dy="8" result="sh"/>
  <feColorMatrix in="sh" type="matrix" values="0 0 0 0 .25  0 0 0 0 .1  0 0 0 0 0  0 0 0 .55 0" result="shadow"/>
  <feMerge><feMergeNode in="shadow"/><feMergeNode in="crust"/></feMerge>
</filter>
<radialGradient id="gold" cx="38%" cy="32%" r="78%">
  <stop offset="0" stop-color="#ffc560"/><stop offset=".35" stop-color="#ee9128"/>
  <stop offset=".75" stop-color="#c25a14"/><stop offset="1" stop-color="#7e300a"/>
</radialGradient>
<filter id="soft2"><feGaussianBlur stdDeviation="2.2"/></filter>
<path id="drum" d="M18,92 C10,40 70,6 128,22 C168,33 196,58 232,70 C252,62 276,64 282,82 C292,92 290,112 276,118 C262,128 244,124 236,112 C200,122 168,150 120,158 C62,166 24,140 18,92 Z"/>
<path id="flat" d="M14,84 C4,62 22,38 44,42 C80,22 150,18 214,30 C244,24 270,40 268,64 C286,84 270,116 244,114 C190,134 110,138 52,124 C26,132 4,110 14,84 Z"/>
<g id="wD"><use href="#drum" fill="url(#gold)" filter="url(#crust)"/>
  <ellipse cx="92" cy="52" rx="30" ry="6" fill="#fff4dc" opacity=".35" filter="url(#soft2)" transform="rotate(-16 92 52)"/></g>
<g id="wF"><use href="#flat" fill="url(#gold)" filter="url(#crust)"/>
  <ellipse cx="120" cy="42" rx="44" ry="6" fill="#fff4dc" opacity=".35" filter="url(#soft2)"/></g>
'''

def wing(kind, cx, cy, ang, s=1.0):
    return f'<use href="#w{kind}" transform="translate({cx} {cy}) rotate({ang}) scale({s}) translate(-150 -85)"/>'

def steam(x, y, h, seed):
    random.seed(seed); d = f'M{x},{y} '
    for i in range(4):
        dx = random.choice([-1, 1]) * random.uniform(14, 26)
        d += f'q{dx},{-h/8} 0,{-h/4} '
    return f'<path d="{d}" stroke="#fff" stroke-width="{random.uniform(22,30):.0f}" fill="none" stroke-linecap="round" opacity=".2" filter="url(#steamBlur)"/>'

# ---------- ведро ----------
bucket = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -120 600 880" width="600" height="880">
<defs>{WING_DEFS}
<linearGradient id="body" x1="0" x2="1">
  <stop offset="0" stop-color="#d98a00"/><stop offset=".18" stop-color="#f6b30c"/><stop offset=".42" stop-color="#ffd54a"/>
  <stop offset=".55" stop-color="#ffcf3a"/><stop offset=".8" stop-color="#f2a800"/><stop offset="1" stop-color="#c47800"/>
</linearGradient>
<linearGradient id="bodyV" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".12" stop-color="#000" stop-opacity="0"/>
  <stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a1800" stop-opacity=".28"/>
</linearGradient>
<linearGradient id="rim" x1="0" x2="1">
  <stop offset="0" stop-color="#e6a000"/><stop offset=".45" stop-color="#fff0a8"/><stop offset="1" stop-color="#e09a00"/>
</linearGradient>
<radialGradient id="inside" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#7a3a0a"/><stop offset="1" stop-color="#3a1604"/></radialGradient>
<filter id="steamBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="11"/></filter>
<filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
</defs>
<ellipse cx="300" cy="736" rx="250" ry="26" fill="#3a1a05" opacity=".55" filter="url(#drop)"/>
<!-- внутренность и задний край -->
<ellipse cx="300" cy="330" rx="246" ry="52" fill="url(#inside)"/>
<!-- крылышки -->
{wing('F', 300, 128, -4, .8)}
{wing('D', 205, 170, -32, .82)}
{wing('D', 405, 168, 212, .82)}
{wing('F', 175, 238, -14, .84)}
{wing('F', 425, 236, 194, .84)}
{wing('D', 300, 214, 8, .86)}
{wing('D', 165, 300, 6, .84)}
{wing('F', 300, 296, -4, .86)}
{wing('D', 438, 300, 178, .84)}
<!-- корпус ведра -->
<path d="M52,330 L98,712 A202,30 0 0 0 502,712 L548,330 A248,54 0 0 1 52,330 Z" fill="url(#body)"/>
<path d="M52,330 L98,712 A202,30 0 0 0 502,712 L548,330 A248,54 0 0 1 52,330 Z" fill="url(#bodyV)"/>
<path d="M548,330 A248,54 0 0 1 52,330" stroke="url(#rim)" stroke-width="22" fill="none" stroke-linecap="round"/>
<path d="M538,336 A240,50 0 0 1 62,336" stroke="#fff6c8" stroke-width="3" fill="none" opacity=".7"/>
<path d="M84,600 L92,690" stroke="#fff" stroke-width="5" opacity=".12" stroke-linecap="round"/>
<!-- пар -->
{steam(250, 40, 170, 3)}{steam(360, 20, 150, 8)}
</svg>'''
open(f'{OUT}/bucket.svg', 'w').write(bucket)

# ---------- крылышки на столе ----------
crumbs = ''.join(f'<circle cx="{random.uniform(20,560):.0f}" cy="{random.uniform(230,300):.0f}" r="{random.uniform(1.5,4):.1f}" fill="#e39a3c" opacity=".85"/>' for _ in range(40))
loose = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 320" width="580" height="320">
<defs>{WING_DEFS}<filter id="drop" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="12"/></filter></defs>
<ellipse cx="290" cy="270" rx="270" ry="34" fill="#2a1003" opacity=".5" filter="url(#drop)"/>
{wing('D', 150, 200, -10, .95)}
{wing('F', 420, 220, 6, .95)}
{wing('F', 260, 120, -18, .9)}
{crumbs}
</svg>'''
open(f'{OUT}/loose.svg', 'w').write(loose)

# ---------- соусы ----------
def ramekin(cx, cy, r, sauce, hi, swirl):
    flutes = ''.join(f'<line x1="{cx + (r-6)*math.sin(t):.1f}" y1="{cy+4}" x2="{cx + (r-14)*math.sin(t):.1f}" y2="{cy + r*0.72:.1f}" stroke="#d9d2c8" stroke-width="3"/>'
                     for t in [i * math.pi / 9 - math.pi/2 + math.pi/18 for i in range(9)])
    return f'''<g>
<ellipse cx="{cx}" cy="{cy + r*0.8}" rx="{r*1.05}" ry="{r*0.22}" fill="#2a1003" opacity=".45" filter="url(#drop)"/>
<path d="M{cx-r},{cy} L{cx-r+14},{cy + r*0.72} A{r-14},{r*0.16} 0 0 0 {cx+r-14},{cy + r*0.72} L{cx+r},{cy} Z" fill="url(#cer)"/>
{flutes}
<ellipse cx="{cx}" cy="{cy}" rx="{r}" ry="{r*0.28}" fill="#fbf8f2"/>
<ellipse cx="{cx}" cy="{cy+3}" rx="{r-12}" ry="{r*0.28-9}" fill="{sauce}"/>
<path d="{swirl}" fill="{sauce}" stroke="{hi}" stroke-width="3" stroke-opacity=".5"/>
<ellipse cx="{cx - r*0.25}" cy="{cy - r*0.22}" rx="{r*0.22}" ry="{r*0.06}" fill="#fff" opacity=".7" filter="url(#soft)"/>
</g>'''
def swirl(cx, cy, r):
    return (f'M{cx-r*0.78},{cy+2} C{cx-r*0.8},{cy-r*0.22} {cx-r*0.35},{cy-r*0.3} {cx-r*0.12},{cy-r*0.34} '
            f'C{cx-r*0.05},{cy-r*0.52} {cx+r*0.12},{cy-r*0.5} {cx+r*0.1},{cy-r*0.34} '
            f'C{cx+r*0.4},{cy-r*0.3} {cx+r*0.8},{cy-r*0.2} {cx+r*0.78},{cy+2} Z')
sauces = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 300" width="520" height="300">
<defs><linearGradient id="cer" x1="0" x2="1"><stop offset="0" stop-color="#d8d0c4"/><stop offset=".4" stop-color="#ffffff"/><stop offset="1" stop-color="#c9c0b3"/></linearGradient>
<filter id="drop" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="10"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="3"/></filter></defs>
{ramekin(330, 110, 118, '#f6efdd', '#ffffff', swirl(330, 110, 118))}
{ramekin(150, 170, 122, '#c51d0c', '#ff6a4a', swirl(150, 170, 122))}
</svg>'''
open(f'{OUT}/sauces.svg', 'w').write(sauces)

# ---------- петрушка ----------
def leaf(x, y, a, s, c):
    return (f'<g transform="translate({x} {y}) rotate({a}) scale({s})">'
            f'<path d="M0,0 C10,-18 30,-22 36,-8 C46,-14 56,-2 48,8 C58,16 48,30 36,24 C30,36 12,32 10,18 C2,14 -2,6 0,0 Z" fill="{c}"/>'
            f'<path d="M2,2 L34,10 M20,6 L30,-6 M22,7 L34,22" stroke="#2d6a1a" stroke-width="1.6" opacity=".6" fill="none"/></g>')
random.seed(2)
parts = []
for i in range(16):
    a = random.uniform(-80, 80); r = random.uniform(20, 95)
    x = 120 + r*math.cos(math.radians(a-90)) ; y = 130 + r*math.sin(math.radians(a-90))*0.8
    parts.append(f'<path d="M120,190 Q{(120+x)/2+10},{(190+y)/2} {x:.0f},{y:.0f}" stroke="#4f9a2c" stroke-width="3" fill="none"/>')
    parts.append(leaf(x, y, a - 20, random.uniform(.9, 1.3), random.choice(['#3f8f24', '#4ea32e', '#5bb33a', '#2f7a1c'])))
parsley = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 220" width="260" height="220">{''.join(parts)}</svg>'''
open(f'{OUT}/parsley.svg', 'w').write(parsley)
print('ok')

table = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 700" width="1080" height="700" preserveAspectRatio="none">
<defs><filter id="grain" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.0025 0.09" numOctaves="4" seed="9"/>
<feColorMatrix type="matrix" values="0 0 0 0 .42  0 0 0 0 .2  0 0 0 0 .06  0 0 0 -1.6 1.25"/>
</filter>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b06a2c"/><stop offset=".5" stop-color="#8a4a1a"/><stop offset="1" stop-color="#5a2c0c"/></linearGradient>
<radialGradient id="glow" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="#ffb648" stop-opacity=".55"/><stop offset="1" stop-color="#ffb648" stop-opacity="0"/></radialGradient></defs>
<rect width="1080" height="700" fill="url(#wood)"/>
<rect width="1080" height="700" filter="url(#grain)" opacity=".7"/>
<g stroke="#3a1a06" stroke-width="3" opacity=".45"><line x1="0" y1="230" x2="1080" y2="250"/><line x1="0" y1="470" x2="1080" y2="500"/></g>
<rect width="1080" height="700" fill="url(#glow)"/>
</svg>"""
open(f'{OUT}/table.svg', 'w').write(table)

def brush(name, c1, c2, streak):
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 300" width="1000" height="300" preserveAspectRatio="none">
<defs><filter id="rough" x="-5%" y="-20%" width="110%" height="140%">
<feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="3" seed="5" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="38" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="streaks" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.002 0.12" numOctaves="2" seed="3"/>
<feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.2 1.1"/></filter>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>
<clipPath id="cp"><path d="M40,40 C300,18 700,22 965,36 C985,110 990,200 958,262 C700,284 300,282 34,266 C12,190 14,110 40,40 Z" filter="url(#rough)"/></clipPath></defs>
<g clip-path="url(#cp)"><rect width="1000" height="300" fill="url(#g)"/>
<rect width="1000" height="300" filter="url(#streaks)" opacity="{streak}"/></g>
</svg>"""
    open(f'{OUT}/brush-{name}.svg', 'w').write(svg)
brush('red', '#ef2a12', '#b80f06', .18)
brush('brown', '#3d1405', '#240900', .12)
brush('yellow', '#ffd23a', '#f5a800', .2)
print('table+brushes ok')
