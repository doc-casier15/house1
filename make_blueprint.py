# -*- coding: utf-8 -*-
"""Generate DreamHouse_Blueprint.pdf — A4 architectural blueprint.
Coordinates are the exact plan units (1 unit = 1 cm) used by the 3D model in DreamHouse.html.
"""
import math
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.colors import HexColor, white

# ---------------------------------------------------------------- palette
INK   = HexColor('#141414')
INK2  = HexColor('#333333')
GREY  = HexColor('#9aa0a6')
ZONE  = HexColor('#f4f2ec')
ZONEB = HexColor('#c9c4b8')
WATER = HexColor('#cfe8f5')
WATERB= HexColor('#2f9fcf')
GREEN = HexColor('#eef4e6')
MUTED = HexColor('#666666')

TH = 8  # wall thickness (plan units)

# ---------------------------------------------------------------- data (mirrors the 3D model)
HOUSE_WALLS = [
    [414,826,890,826,[[430,490,'w'],[560,650,'d']]],
    [1110,826,1585,826,[[1120,1200,'w']]],
    [890,760,890,826,None],[1110,760,1110,826,None],
    [890,760,1110,760,[[945,1055,'d']]],
    [414,826,414,1273,[[860,970,'w'],[1080,1180,'w']]],
    [414,1273,1585,1273,[[700,820,'w'],[930,1020,'w'],[1190,1300,'w'],[1450,1530,'w']]],
    [1585,580,1585,1273,[[648,762,'w'],[945,1010,'w'],[1120,1205,'w']]],
    [1110,580,1585,580,[[1175,1265,'w'],[1335,1425,'w'],[1465,1555,'w']]],
    [1110,580,1110,826,[[640,730,'d']]],
    [414,1022,1585,1022,[[455,545,'d'],[920,1040,'o'],[1100,1190,'o']]],
    [690,826,690,1022,[[880,960,'d']]],
    [820,826,820,1022,None],
    [1320,826,1320,1022,[[905,990,'d']]],
    [1480,826,1480,930,None],
    [1480,930,1585,930,[[1495,1575,'d']]],
    [651,1022,651,1273,None],
    [870,1022,870,1273,[[1085,1170,'d']]],
    [1085,1022,1085,1273,[[1055,1165,'o']]],
    [1400,1022,1400,1273,[[1095,1180,'d']]],
]
ROOM_BOX = [
    ['Master Bedroom',414,826,690,1022],['Washroom',690,826,820,1022],['Living Room',820,826,1320,1022],
    ['Entrance Foyer',890,740,1110,826],['Bedroom 2',1320,826,1585,1022],['Washroom',1480,826,1585,930],
    ['Pond Courtyard',414,1022,651,1273],['Guest Bedroom',651,1022,870,1273],['Dining',870,1022,1085,1273],
    ['Kitchen',1085,1022,1400,1273],['Store',1400,1022,1585,1273],['Function Hall',1110,580,1585,826],
]
SITE_BOX = [
    ['Garden',414,142,890,580,'g'],['Bappa Temple Court',414,580,890,826,'p'],['Driveway',890,142,1110,826,'p'],
    ['Parking',1110,142,1585,352,'p'],['Swimming Pool',1110,352,1585,580,'w'],['Court',142,1273,414,1273,'p'],
    ['Studio (West)',142,458,414,1273,'p'],['Studio (East)',1585,457,1857,1273,'p'],
]
FURN = [
    [455,830,180,190],[418,832,40,40],[645,832,40,40],[640,900,45,110],
    [700,850,40,60],[700,950,40,60],[762,832,55,55],
    [850,845,260,90],[950,975,130,60],[900,1000,300,25],[1150,850,120,150],
    [900,744,80,40],
    [1335,935,160,85],[1330,832,40,45],[1525,940,45,80],
    [1490,835,40,45],[1530,838,50,55],
    [690,1050,150,190],[660,1030,140,45],[830,1055,40,110],
    [905,1095,150,150],[880,1075,50,40],[880,1195,50,40],[1055,1075,40,40],[1055,1195,40,40],
    [1090,1030,300,60],[1340,1095,52,170],[1150,1170,150,60],[1360,1032,38,58],
    [1410,1032,40,230],[1548,1032,35,230],
    [1160,620,180,90],[1180,720,140,60],[1420,600,150,150],
]
TREES = [[520,215],[780,215],[520,455],[780,455],[300,1100],[1700,1100],[700,690]]

# ---------------------------------------------------------------- sheet helper
class Sheet:
    def __init__(self, c, xmin, ytop, xmax, ybot, pw, ph, margin=26.0):
        self.c = c
        w = xmax - xmin
        h = ybot - ytop
        aw = pw - 2 * margin
        ah = ph - 2 * margin
        self.s = min(aw / w, ah / h)
        self.ox = margin + (aw - w * self.s) / 2.0
        self.oy = margin + (ah - h * self.s) / 2.0
        self.xmin, self.ytop, self.xmax, self.ybot = xmin, ytop, xmax, ybot

    def px(self, x): return self.ox + (x - self.xmin) * self.s
    def py(self, y): return self.oy + (self.ybot - y) * self.s

    # ---- primitives (plan-unit inputs) ----
    def rect(self, x, y, w, h, fill=None, stroke=None, lw=1.0, dash=None):
        c = self.c
        c.saveState()
        c.setLineWidth(lw * self.s)
        if dash: c.setDash([d * self.s for d in dash])
        else: c.setDash()
        if fill is not None: c.setFillColor(fill)
        if stroke is not None: c.setStrokeColor(stroke)
        c.rect(self.px(x), self.py(y + h), w * self.s, h * self.s,
               fill=1 if fill is not None else 0, stroke=1 if stroke is not None else 0)
        c.restoreState()

    def line(self, x1, y1, x2, y2, color=INK, lw=1.0, dash=None):
        c = self.c
        c.saveState()
        c.setStrokeColor(color); c.setLineWidth(lw * self.s)
        if dash: c.setDash([d * self.s for d in dash])
        else: c.setDash()
        c.line(self.px(x1), self.py(y1), self.px(x2), self.py(y2))
        c.restoreState()

    def poly(self, pts, fill=None, stroke=None, lw=1.0, dash=None):
        c = self.c
        c.saveState()
        p = c.beginPath()
        first = True
        for (x, y) in pts:
            X, Y = self.px(x), self.py(y)
            if first: p.moveTo(X, Y); first = False
            else: p.lineTo(X, Y)
        c.setLineWidth(lw * self.s)
        if dash: c.setDash([d * self.s for d in dash])
        else: c.setDash()
        if fill is not None: c.setFillColor(fill)
        if stroke is not None: c.setStrokeColor(stroke)
        c.drawPath(p, fill=1 if fill is not None else 0, stroke=1 if stroke is not None else 0)
        c.restoreState()

    def arc(self, pts, color=INK, lw=0.6):
        self.poly(pts, stroke=color, lw=lw)

    def circle(self, x, y, r, fill=None, stroke=None, lw=1.0, dash=None):
        c = self.c
        c.saveState()
        c.setLineWidth(lw * self.s)
        if dash: c.setDash([d * self.s for d in dash])
        else: c.setDash()
        if fill is not None: c.setFillColor(fill)
        if stroke is not None: c.setStrokeColor(stroke)
        c.circle(self.px(x), self.py(y), r * self.s,
                 fill=1 if fill is not None else 0, stroke=1 if stroke is not None else 0)
        c.restoreState()

    def text(self, x, y, t, size=26, anchor='middle', bold=False, color=INK, rot=0):
        c = self.c
        c.saveState()
        c.setFillColor(color)
        c.setFont('Helvetica-Bold' if bold else 'Helvetica', size * self.s)
        c.translate(self.px(x), self.py(y))
        if rot: c.rotate(rot)
        if anchor == 'middle': c.drawCentredString(0, 0, t)
        elif anchor == 'start': c.drawString(0, 0, t)
        else: c.drawRightString(0, 0, t)
        c.restoreState()

# ---------------------------------------------------------------- drawing
def draw_walls(sh):
    # poché (solid wall bodies)
    for w in HOUSE_WALLS:
        x1, y1, x2, y2 = w[0], w[1], w[2], w[3]
        if y1 == y2:
            sh.rect(min(x1, x2), y1 - TH / 2.0, abs(x2 - x1), TH, fill=INK)
        else:
            sh.rect(x1 - TH / 2.0, min(y1, y2), TH, abs(y2 - y1), fill=INK)
    # openings, doors, windows
    for w in HOUSE_WALLS:
        x1, y1, x2, y2, ops = w[0], w[1], w[2], w[3], w[4]
        if not ops: continue
        hz = (y1 == y2)
        for o in ops:
            a, b, t = o[0], o[1], o[2]
            L = b - a
            if hz:
                sh.rect(a, y1 - TH / 2.0 - 1, L, TH + 2, fill=white)
                if t == 'd':
                    sh.line(a, y1, a, y1 + L, color=INK, lw=1.8)
                    pts = [(a + L * math.sin(k / 12.0 * math.pi / 2), y1 + L * math.cos(k / 12.0 * math.pi / 2)) for k in range(13)]
                    sh.arc(pts, lw=1.2)
                elif t == 'w':
                    sh.line(a, y1 - TH / 2.0, b, y1 - TH / 2.0, lw=1.1)
                    sh.line(a, y1 + TH / 2.0, b, y1 + TH / 2.0, lw=1.1)
                    sh.line(a, y1, b, y1, lw=0.8)
            else:
                sh.rect(x1 - TH / 2.0 - 1, a, TH + 2, L, fill=white)
                if t == 'd':
                    sh.line(x1, a, x1 + L, a, color=INK, lw=1.8)
                    pts = [(x1 + L * math.cos(k / 12.0 * math.pi / 2), a + L * math.sin(k / 12.0 * math.pi / 2)) for k in range(13)]
                    sh.arc(pts, lw=1.2)
                elif t == 'w':
                    sh.line(x1 - TH / 2.0, a, x1 - TH / 2.0, b, lw=1.1)
                    sh.line(x1 + TH / 2.0, a, x1 + TH / 2.0, b, lw=1.1)
                    sh.line(x1, a, x1, b, lw=0.8)

def draw_rooms(sh, fill=None):
    for r in ROOM_BOX:
        x1, y1, x2, y2 = r[1], r[2], r[3], r[4]
        if fill is not None:
            sh.rect(x1, y1, x2 - x1, y2 - y1, fill=fill)
    for r in ROOM_BOX:
        cx = (r[1] + r[3]) / 2.0
        cy = (r[2] + r[4]) / 2.0
        ar = (r[3] - r[1]) * (r[4] - r[2]) / 10000.0
        sh.text(cx, cy - 6, r[0], size=30, bold=True, color=HexColor('#161616'))
        sh.text(cx, cy + 26, '%.1f m\u00b2 (est.)' % ar, size=21, color=MUTED)

def draw_furn(sh):
    for f in FURN:
        if f[2] <= 0: continue
        sh.rect(f[0], f[1], f[2], f[3], stroke=GREY, lw=1.4, dash=[7, 4])

def draw_dims(sh):
    # house width
    sh.line(414, 700, 1585, 700, color=INK2, lw=1.2)
    sh.line(414, 690, 414, 712, color=INK2, lw=1.2)
    sh.line(1585, 690, 1585, 712, color=INK2, lw=1.2)
    sh.text(999, 690, 'approx. 11.71 m (est.)', size=22, color=INK2)
    # house depth
    sh.line(360, 826, 360, 1273, color=INK2, lw=1.2)
    sh.line(350, 826, 372, 826, color=INK2, lw=1.2)
    sh.line(350, 1273, 372, 1273, color=INK2, lw=1.2)
    sh.text(352, 1055, 'approx. 4.47 m (est.)', size=22, color=INK2, rot=90)

def draw_north(sh, x, y):
    sh.circle(x, y, 42, fill=white, stroke=INK, lw=1.6)
    sh.poly([(x, y - 36), (x + 11, y + 8), (x, y), (x - 11, y + 8)], fill=INK)
    sh.text(x, y - 60, 'N', size=26, bold=True)

def draw_scalebar(sh, x, y):
    for i in range(4):
        sh.rect(x + i * 100, y, 100, 16, fill=(INK if i % 2 else white), stroke=INK, lw=1.0)
    for i, t in enumerate(['0', '1', '2', '3', '4 m']):
        sh.text(x + i * 100, y + 30, t, size=20)

def draw_legend(sh, x, y):
    sh.text(x, y - 30, 'LEGEND', size=22, bold=True, anchor='start')
    rows = [
        ('wall',   'Wall (poche / thickness)'),
        ('door',   'Door + swing direction'),
        ('window', 'Window'),
        ('furn',   'Furniture (estimated)'),
        ('water',  'Water / swimming pool'),
    ]
    for i, (kind, label) in enumerate(rows):
        yy = y + i * 32
        if kind == 'wall':
            sh.rect(x, yy + 6, 30, 10, fill=INK)
        elif kind == 'door':
            sh.line(x, yy + 28, x, yy + 4, color=INK, lw=1.4)
            pts = [(x + 24 * math.sin(k / 10.0 * math.pi / 2), yy + 28 - 24 * math.cos(k / 10.0 * math.pi / 2)) for k in range(11)]
            sh.arc(pts, lw=1.2)
        elif kind == 'window':
            sh.rect(x, yy + 10, 30, 6, fill=white, stroke=INK, lw=1.0)
            sh.line(x, yy + 13, x + 30, yy + 13, color=INK, lw=0.9)
        elif kind == 'furn':
            sh.rect(x, yy + 6, 30, 14, stroke=GREY, lw=1.4, dash=[6, 4])
        elif kind == 'water':
            sh.rect(x, yy + 8, 30, 10, fill=WATER, stroke=WATERB, lw=1.0)
        sh.text(x + 46, yy + 18, label, size=20, anchor='start', color=HexColor('#222222'))

def draw_titleblock(sh, x, y, title, sub):
    sh.rect(x, y, 560, 150, fill=white, stroke=INK, lw=1.6)
    sh.line(x, y + 54, x + 560, y + 54, color=INK, lw=1.0)
    sh.line(x, y + 100, x + 560, y + 100, color=HexColor('#bbbbbb'), lw=0.8)
    sh.text(x + 16, y + 8, 'DREAM HOUSE - ' + title, size=28, bold=True, anchor='start')
    sh.text(x + 16, y + 64, sub, size=19, anchor='start', color=INK2)
    sh.text(x + 16, y + 112, 'All dimensions estimated (1 unit = 1 cm). Not for construction.', size=17, anchor='start', color=INK2)
    sh.text(x + 16, y + 134, 'Derived from the live 3D walkthrough model.', size=17, anchor='start', color=INK2)

def hatch(sh, x, y, w, h, color=HexColor('#dcd7ca')):
    c = sh.c
    c.saveState()
    p = c.beginPath()
    p.rect(sh.px(x), sh.py(y + h), w * sh.s, h * sh.s)
    c.clipPath(p, stroke=0, fill=0)
    step = 14
    n = int((h + w) / step) + 2
    for i in range(-n, n + 2):
        x0 = x - h + i * step
        sh.line(x0, y, x0 + h, y + h, color=color, lw=1.4)
    c.restoreState()

# ---------------------------------------------------------------- pages
def page_cover(c, pw, ph):
    c.setFillColor(white); c.rect(0, 0, pw, ph, fill=1, stroke=0)
    M = 34
    c.setStrokeColor(INK); c.setLineWidth(2.0)
    c.rect(M, M, pw - 2 * M, ph - 2 * M, fill=0, stroke=1)
    c.setLineWidth(0.8)
    c.rect(M + 8, M + 8, pw - 2 * M - 16, ph - 2 * M - 16, fill=0, stroke=1)
    cx = pw / 2.0
    c.setFillColor(INK); c.setFont('Helvetica-Bold', 40)
    c.drawCentredString(cx, ph - 130, 'DREAM HOUSE')
    c.setFont('Helvetica', 16); c.setFillColor(INK2)
    c.drawCentredString(cx, ph - 158, '3D INTERACTIVE WALKTHROUGH')
    c.drawCentredString(cx, ph - 180, 'ARCHITECTURAL BLUEPRINT  -  A4 PRINT SET')
    c.setStrokeColor(INK); c.setLineWidth(1.2)
    c.line(M + 60, ph - 200, pw - M - 60, ph - 200)
    # index
    c.setFillColor(INK); c.setFont('Helvetica-Bold', 14)
    c.drawString(M + 40, ph - 240, 'SHEET INDEX')
    c.setFont('Helvetica', 12); c.setFillColor(INK2)
    idx = [('Sheet 01', 'Site Plan  -  property, garden, parking, pool, temple, studios'),
           ('Sheet 02', 'Ground Floor Plan  -  rooms, doors, windows, furniture')]
    for i, (a, b) in enumerate(idx):
        yy = ph - 266 - i * 22
        c.setFillColor(INK); c.setFont('Helvetica-Bold', 12); c.drawString(M + 40, yy, a)
        c.setFillColor(INK2); c.setFont('Helvetica', 12); c.drawString(M + 110, yy, b)
    # notes
    c.setFillColor(INK); c.setFont('Helvetica-Bold', 14)
    c.drawString(M + 40, ph - 350, 'NOTES')
    c.setFillColor(INK2); c.setFont('Helvetica', 11)
    notes = [
        '1.  Plan coordinates are the same units used by the live 3D model (1 unit = 1 cm).',
        '2.  Wall thickness is drawn to scale (approx. 200 mm / 8 units).',
        '3.  Door swings indicate opening directions; windows are shown in the wall line.',
        '4.  All dimensions are ESTIMATED from the model geometry and are not survey data.',
        '5.  Furniture blocks are indicative only and marked with dashed lines.',
        '6.  This drawing set is not for construction; verify all measurements on site.',
    ]
    for i, t in enumerate(notes):
        c.drawString(M + 46, ph - 372 - i * 18, t)
    # north + scale note
    c.setFillColor(INK); c.setFont('Helvetica-Bold', 12)
    c.drawString(M + 40, ph - 520, 'ORIENTATION')
    c.setStrokeColor(INK); c.setLineWidth(1.4)
    c.circle(M + 70, ph - 570, 20, fill=0, stroke=1)
    c.setFillColor(INK)
    p = c.beginPath(); p.moveTo(M + 70, ph - 586); p.lineTo(M + 76, ph - 562); p.lineTo(M + 70, ph - 566); p.lineTo(M + 64, ph - 562); p.close()
    c.drawPath(p, fill=1, stroke=0)
    c.setFont('Helvetica-Bold', 10); c.drawCentredString(M + 70, ph - 600, 'N')
    c.setFillColor(INK2); c.setFont('Helvetica', 11)
    c.drawString(M + 110, ph - 566, 'North is toward the main gate elevation (top of the plans).')
    c.drawString(M + 110, ph - 584, 'Scale is indicated by the metre scale bar on each sheet.')
    # footer
    c.setFillColor(INK2); c.setFont('Helvetica', 10)
    c.drawCentredString(cx, M + 26, 'Generated from the DreamHouse.html 3D application  -  estimated dimensions, not for construction')
    c.drawCentredString(cx, M + 40, 'DREAM HOUSE  -  ARCHITECTURAL BLUEPRINT')

def page_site(c, pw, ph):
    c.setFillColor(white); c.rect(0, 0, pw, ph, fill=1, stroke=0)
    sh = Sheet(c, -40, -60, 2020, 1520, pw, ph)
    # site zones
    for z in SITE_BOX:
        x1, y1, x2, y2, k = z[1], z[2], z[3], z[4], z[5]
        fill = GREEN if k == 'g' else (WATER if k == 'w' else ZONE)
        sh.rect(x1, y1, x2 - x1, y2 - y1, fill=fill, stroke=ZONEB, lw=1.4)
        if k == 'g': hatch(sh, x1, y1, x2 - x1, y2 - y1)
        sh.text((x1 + x2) / 2.0, (y1 + y2) / 2.0, z[0], size=26, color=MUTED)
    # road at gate
    sh.rect(890, 118, 220, 24, fill=HexColor('#3a3f45'))
    # compound wall
    cw = [[222,142,878,142],[1122,142,1778,142],[142,142,142,1273],[1857,142,1857,1273],[142,1273,1857,1273]]
    for w in cw:
        if w[1] == w[3]: sh.rect(w[0], w[1] - 7, w[2] - w[0], 14, fill=INK)
        else: sh.rect(w[0] - 7, w[1], 14, w[3] - w[1], fill=INK)
    sh.text(500, 112, 'WICKET', size=24, color=INK2)
    sh.text(1000, 110, 'MAIN GATE', size=26, bold=True, color=INK2)
    sh.text(1820, 112, 'GATE 2', size=24, color=INK2)
    # house
    draw_walls(sh)
    draw_rooms(sh)
    draw_dims(sh)
    # pool water detail + courtyard pond
    sh.rect(1162, 397, 376, 141, stroke=WATERB, lw=1.6)
    sh.rect(462, 1078, 140, 140, fill=WATER, stroke=WATERB, lw=1.4)
    sh.text(532, 1152, 'pond', size=20, color=HexColor('#2f6f8f'))
    # trees
    for p in TREES:
        sh.circle(p[0], p[1], 26, stroke=HexColor('#4f7f34'), lw=1.6)
        sh.circle(p[0], p[1], 8, fill=HexColor('#4f7f34'))
    # compound dims
    sh.text(999, 82, 'approx. 17.15 m (est.)', size=22, color=INK2)
    sh.text(96, 700, 'approx. 11.31 m (est.)', size=22, color=INK2, rot=90)
    # annotations
    draw_north(sh, 1940, 10)
    draw_scalebar(sh, 680, 1430)
    draw_legend(sh, 60, 1335)
    draw_titleblock(sh, 1180, 1335, 'SITE PLAN', 'Property boundary, garden, parking, pool, temple, courtyard and studios.')

def page_ground(c, pw, ph):
    c.setFillColor(white); c.rect(0, 0, pw, ph, fill=1, stroke=0)
    sh = Sheet(c, 350, 540, 1700, 1500, pw, ph)
    draw_rooms(sh, fill=HexColor('#fbfbfb'))
    draw_furn(sh)
    draw_walls(sh)
    draw_rooms(sh)
    draw_dims(sh)
    # courtyard pond
    sh.rect(462, 1078, 140, 140, fill=WATER, stroke=WATERB, lw=1.4)
    sh.text(532, 1152, 'pond', size=20, color=HexColor('#2f6f8f'))
    draw_north(sh, 1640, 620)
    draw_scalebar(sh, 460, 610)
    draw_legend(sh, 370, 1300)
    draw_titleblock(sh, 1080, 1320, 'GROUND FLOOR', 'Room layout, wall thickness, doors with swing, windows and furniture.')

def main():
    out = '/workspace/DreamHouse_Blueprint.pdf'
    c = canvas.Canvas(out, pagesize=A4)
    c.setTitle('Dream House - Architectural Blueprint')
    c.setAuthor('Dream House 3D')
    c.setSubject('A4 architectural plan set (estimated dimensions)')
    # page 1 cover (portrait)
    c.setPageSize(A4)
    page_cover(c, A4[0], A4[1])
    c.showPage()
    # page 2 site plan (landscape)
    L = landscape(A4)
    c.setPageSize(L)
    page_site(c, L[0], L[1])
    c.showPage()
    # page 3 ground floor (landscape)
    c.setPageSize(L)
    page_ground(c, L[0], L[1])
    c.showPage()
    c.save()
    print('wrote', out)

if __name__ == '__main__':
    main()
