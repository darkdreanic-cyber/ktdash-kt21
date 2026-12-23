"""The terrain sets of the KT18, KT24 and community killzones, read by build_terrain.py.

cut(): a piece cut out of a map picture: map id, box on its board in inches (left, top, right, bottom), degrees
       clockwise to straighten it, and optionally a clip polygon (inches; whole=True when it is the footprint itself), grey=True,
       the mask's threshold t, open (how thick the lines to strip off are) or erase (boxes in inches; unturned pieces only).
draw(): a flat piece drawn from its size in inches: shapes are ('poly'|'circle'|'line', colour, points).
"""

KITS = []


def kit(id, name, book, editions, **k):
    """editions: the ones it is offered in; its traits are worded for the first."""
    KITS.append(dict(id=id, name=name, book=book, editions=editions.split(), pieces=[], **k))


def cut(id, name, count, traits, src, box, rot=0, **k):
    KITS[-1]['pieces'].append(dict(id=id, name=name, count=count, traits=traits, src=src, box=box, rot=rot, **k))


def draw(id, name, count, traits, w, h, shapes=None, outline=None, **k):
    KITS[-1]['pieces'].append(dict(id=id, name=name, count=count, traits=traits, w=w, h=h, shapes=shapes, outline=outline, **k))


def box(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


GREEN, WALL, DARK, GREY, PALE = '#5f7466', '#14181f', '#2b3831', '#8b8f8d', '#d9dbd8'
KT18 = 'The pieces shown on its maps. Terrain rules: Core Manual and the killzone booklet.'

# ---------------------------------------------------------------- KT18
kit('imperialis', 'Sector Imperialis', 'Kill Team 2018 Core Manual', 'kt18', note=KT18)
cut('ruin-large', 'Large Ruin with Floors', 1, '', 'kt18-elites-11', (17.5, 12.4, 28.9, 21.2), centre=True)
cut('ruin-corner', 'Ruined Corner with Floor', 1, '', 'kt18-elites-11', (.8, 1.1, 8.1, 6.4))
cut('wall-long', 'Long Ruined Wall', 1, '', 'kt18-elites-11', (9, 3, 14.2, 12.9), open=2)
cut('wall-bent', 'Angled Ruined Wall', 1, '', 'kt18-elites-11', (16.1, 6, 23.7, 10))
cut('wall-u', 'Ruined Wall', 1, '', 'kt18-elites-05', (11.4, 15.3, 17.6, 18.5), open=2)
cut('wall-corner', 'Small Ruined Corner', 2, '', 'kt18-elites-05', (18.3, 7.2, 21.2, 9.7))

kit('mechanicus', 'Sector Mechanicus', 'Killzone: Sector Mechanicus', 'kt18', note=KT18)
cut('furnace', 'Ferratonic Furnace with Gantries', 1, '', 'kt18-killzones-07', (5.2, 5.8, 27, 21), 6, centre=True, grey=True)
cut('stack-wide', 'Alchomite Stack (wide)', 1, '', 'kt18-killzones-07', (18, 2.8, 25.3, 9.4), grey=True, whole=True,
    clip=[(18.4, 3.9), (18.6, 3.2), (19.4, 3), (20.1, 3.4), (20.5, 4.4), (21.07, 4.75), (21.85, 4.39), (22.72, 4.31), (23.56, 4.53), (24.27, 5.03), (24.77, 5.74), (24.99, 6.58), (24.91, 7.45), (24.55, 8.23), (23.93, 8.85), (23.15, 9.21), (22.28, 9.29), (21.44, 9.07), (20.73, 8.57), (20.23, 7.86), (20.01, 7.02), (20.3, 5.4), (18.9, 4.8)])
cut('stack', 'Alchomite Stack', 1, '', 'kt18-killzones-11', (.3, 16.4, 6.6, 21.9), grey=True)
cut('conduit-1', 'Thermic Plasma Conduit', 1, '', 'kt18-killzones-07', (3, 2.4, 14.5, 11.5), 8, grey=True)
cut('conduit-2', 'Thermic Plasma Conduit', 1, '', 'kt18-killzones-11', (5.2, 2.4, 14.9, 14.9), 9, grey=True,
    clip=[(5.3, 3.4), (8.2, 2.4), (8.2, 8.2), (14.9, 7), (14.9, 9.4), (8.4, 10.4), (14.7, 11.8), (14.7, 14.9), (7.2, 14.9), (5.4, 10)])

kit('munitorum', 'Sector Munitorum', 'Killzone: Sector Munitorum', 'kt18', note=KT18)
cut('container', 'Munitorum Armoured Container', 3, '', 'kt18-killzones-13', (.6, 15.7, 8.1, 21.9), 25)
cut('crane', 'Galvanic Magnacrane', 1, '', 'kt18-killzones-17', (9.3, 1.8, 16.4, 15.7), 17, open=3)
cut('servohauler-1', 'Galvanic Servohauler', 1, '', 'kt18-killzones-17', (12.2, 1.9, 17.1, 6.1), 15)
cut('servohauler-2', 'Galvanic Servohauler', 1, '', 'kt18-killzones-17', (8, 16, 13, 21.1), 28)
cut('crate', 'Munitorum Crate', 2, '', 'kt18-killzones-13', (9.5, 7.3, 12.6, 10.4), 26)
cut('ammo-crate', 'Ammo Crate', 3, '', 'kt18-killzones-17', (22.9, 12.9, 24.8, 15.3), 24)
cut('barrels', 'Promethium Barrels', 3, '', 'kt18-killzones-13', (2.1, 13.6, 4.4, 15.7))

kit('death-world', 'Death World Forest', 'Killzone: Death World Forest', 'kt18', note=KT18)
cut('gorse-yellow', 'Barbed Venomgorse', 1, '', 'kt18-killzones-02', (8.4, 7.9, 13.3, 16), t=44, open=2)
cut('gorse-red', 'Barbed Venomgorse (pair)', 1, '', 'kt18-killzones-01', (13.9, 6, 22.8, 12.7), t=44, open=2)
cut('gorse-blue', 'Barbed Venomgorse', 1, '', 'kt18-killzones-02', (16, 5.4, 25.7, 11.2), t=44, open=2)
cut('eldritch-ruin', 'Eldritch Ruin', 1, '', 'kt18-killzones-01', (.4, 5.7, 7.5, 13.9), t=44)
cut('spines-long', 'Shardwrack Spines', 1, '', 'kt18-killzones-01', (25.6, 4.6, 29.9, 16), t=44)
cut('spines-short', 'Shardwrack Spines', 1, '', 'kt18-killzones-01', (8.8, 10.6, 14.1, 13), t=44)
cut('gorse-small', 'Venomgorse Sapling', 1, '', 'kt18-killzones-01', (2.9, .3, 8.8, 5.9), t=44)

kit('martyrs', 'Wall of Martyrs', 'Killzone: Wall of Martyrs', 'kt18', note=KT18)
cut('bunker', 'Command Bunker', 1, '', 'kt18-killzones-21', (11.1, 7.1, 19.2, 13.5), whole=True, centre=True,
    clip=[(11.3, 7.9), (17, 7.9), (17.2, 7.4), (18.4, 7.4), (18.6, 7.9), (19, 8.2), (18.9, 12.6), (15.4, 12.7), (14.9, 13.3), (12.6, 13.3), (11.4, 12.2)])
cut('trench', 'Trench', 1, '', 'kt18-killzones-21', (6.9, .3, 24.8, 7.1), open=3)
cut('trench-junction', 'Trench with Junction', 1, '', 'kt18-killzones-21', (5.2, 10.7, 23.6, 21.7), open=3)

kit('fronteris', 'Sector Fronteris', 'Killzone: Sector Fronteris', 'kt18', note=KT18)
cut('building', 'Frontier Building', 1, '', 'kt18-annual-25', (5, 5.9, 16.1, 15.1), 14.4, open=2, centre=True)
cut('ruin-1', 'Ruined Building Corner', 1, '', 'kt18-annual-06', (3.1, 14.9, 10.5, 20.1), 17)
cut('ruin-2', 'Ruined Building Corner', 1, '', 'kt18-annual-06', (3.4, 1.8, 9.3, 5.4), 17)
cut('wall', 'Building Wall', 1, '', 'kt18-annual-06', (15.9, 15.8, 22.8, 19.6), 18)
cut('barricade', 'Broken Wall', 2, '', 'kt18-annual-25', (25.4, 8.2, 27.6, 12.3), 15, t=30)
cut('crate', 'Supply Crate', 2, '', 'kt18-annual-06', (5.3, 11.3, 7.9, 13.3), -18)

kit('sanctoris', 'Sector Sanctoris', 'Killzone: Sector Sanctoris', 'kt18', note=KT18)
cut('statue-fallen', 'Fallen Statue', 1, '', 'kt18-annual-31', (23.6, 1.7, 29.2, 6.2), t=26)
cut('statue-broken', 'Broken Statue', 1, '', 'kt18-annual-31', (2.4, 16.2, 7.2, 20.7), t=26)
cut('sewer', 'Sewer Entrance', 1, '', 'kt18-annual-31', (24.5, 16.5, 28.9, 21.2), t=26)
cut('column', 'Fallen Column', 1, '', 'kt18-annual-31', (11.8, 12.7, 15.6, 17.5), 24, whole=True,
    clip=[(12.2, 13.5), (13.2, 13.1), (13.9, 14.3), (14.9, 15.6), (15.1, 16.7), (14.3, 17.1), (13.5, 16.3), (13.2, 15)])
cut('rubble-1', 'Statue Rubble', 1, '', 'kt18-annual-08', (25.1, 14.7, 29.1, 17.1), t=26)
cut('rubble-2', 'Statue Rubble', 1, '', 'kt18-annual-31', (3.1, 2.9, 6, 5.1), t=26)
cut('wall-corner', 'Ruined Cloister Corner', 1, '', 'kt18-annual-08', (7.7, 5.3, 13.2, 9.4), t=24)
cut('wall', 'Ruined Cloister', 1, '', 'kt18-annual-08', (11.7, 12.4, 20, 15.3), t=24,
    erase=[(13.8, 12.4, 15.4, 12.85), (13.8, 13.6, 15.4, 15.3)])

# ---------------------------------------------------------------- KT24
W = .22


def walls(*segs):
    return [('line', WALL, s) for s in segs]


kit('volkus', 'Volkus', 'Kill Team 2024 Core Book; sizes from the Approved Ops maps', 'kt24',
    note='Letters as on the maps. L, M and N are the rubble fixed inside the strongholds.')
up_b = [(4.2, 0), (7.9, 0), (7.9, 7.8), (4.2, 7.8), (4.2, 6.2), (5.3, 4.7), (5.3, 3.2), (4.2, 2.3)]
draw('stronghold-b', 'B: Stronghold', 1, 'Heavy; upper level Vantage; door Accessible', 7.9, 7.8,
     [('poly', '#c3c8c4', box(0, 0, 7.9, 7.8)), ('poly', GREEN, up_b), ('poly', DARK, box(5.7, 0, 7.9, 2.2)),
      ('poly', GREEN, box(.3, .3, 2.7, 1.4)), ('poly', GREEN, box(.3, 5.7, 3.7, 7.5))] +
     walls([(.11, .11), (7.79, .11), (7.79, 7.69), (.11, 7.69), (.11, .11)]) + [('door', PALE, [(7.79, 2.5), (7.79, 4.4)])], centre=True)
up_a = [(5.4, 0), (7.9, 0), (7.9, 5.9), (2.4, 5.9), (2.4, 4.5), (3.4, 4.2), (4.6, 3), (4.6, 2), (5.4, 1.2)]
draw('stronghold-a', 'A: Stronghold', 1, 'Heavy; upper level Vantage; door Accessible', 7.9, 5.9,
     [('poly', '#c3c8c4', box(0, 0, 7.9, 5.9)), ('poly', GREEN, up_a), ('poly', GREEN, box(.3, 3.2, 1.9, 5.6))] +
     walls([(.11, .11), (7.79, .11), (7.79, 5.79), (.11, 5.79), (.11, .11)]) + [('door', PALE, [(7.79, 3.5), (7.79, 5.3)])])
c = [(0, .4), (.9, .9), (1.4, .4), (2.2, .8), (2.7, .4), (3.7, .4), (3.6, 1.3), (4, 1.7), (3.4, 2.4), (3.8, 3.4), (3.4, 4.5), (3.6, 5.2), (3.5, 6.3), (0, 6.3)]
draw('large-ruin-c', 'C: Large Ruin', 1, 'Heavy; upper level Vantage; upper rampart Light; door Accessible', 4.2, 6.3,
     [('poly', GREEN, c)] + walls([(.11, 0), (.11, 6.19), (4.2, 6.19)]) + [('door', PALE, [(.5, 6.19), (2.3, 6.19)])],
     [(0, 0), (.22, 0), (.22, .4)] + c[1:12] + [(3.6, 6.08), (4.2, 6.08), (4.2, 6.3), (0, 6.3)])
d = [(0, 0), (3.3, 0), (3.2, 1), (3.4, 1.4), (3.2, 2.6), (3.4, 3.6), (2.2, 3.4), (1.6, 3.9), (1, 3.9), (.7, 4.4), (.9, 5), (.3, 5.5), (0, 5.5)]
draw('large-ruin-d', 'D: Large Ruin', 1, 'Heavy; upper level Vantage; upper rampart Light; door Accessible', 3.7, 5.6,
     [('poly', GREEN, d)] + walls([(.11, 5.6), (.11, .11), (3.7, .11)]) + [('door', PALE, [(.11, .6), (.11, 2.4)])],
     [(0, 0), (3.7, 0), (3.7, .22), (3.28, .22)] + d[2:12] + [(.22, 5.6), (0, 5.6)])
draw('small-ruin-e', 'E: Small Ruin', 1, 'Heavy', 3, 5.4, walls([(0, .11), (2.89, .11), (2.89, 5.4)]),
     [(0, 0), (3, 0), (3, 5.4), (3 - W, 5.4), (3 - W, W), (0, W)])
draw('small-ruin-f', 'F: Small Ruin', 1, 'Heavy', 1.5, 4.7, walls([(1.5, .11), (.11, .11), (.11, 4.7)]),
     [(0, 0), (1.5, 0), (1.5, W), (W, W), (W, 4.7), (0, 4.7)])
for l, nm, tr, w, h in (('G', 'Heavy Rubble', 'Heavy', 1, 3), ('H', 'Heavy Rubble', 'Heavy', 1, 2.7), ('I', 'Light Rubble', 'Light', 3.6, 2),
                        ('J', 'Light Rubble', 'Light', .7, 2.4), ('K', 'Light Rubble', 'Light', .8, 2)):
    draw('rubble-' + l.lower(), f'{l}: {nm}', 1, tr, w, h)

kit('hivesprawl', 'Hivesprawl', 'Approved Ops 2026', 'kt24', note='Letters as on the maps.')
RUIN = 'Heavy; upper level Vantage and Ceiling; upper rampart Light; door Accessible'
cut('ruin-a', 'A: Manufactorum Ruin', 1, RUIN, 'kt24-ao26-hivesprawl-02', (6.1, 8.5, 11.3, 15.1))
cut('ruin-b', 'B: Manufactorum Ruin', 1, RUIN, 'kt24-ao26-hivesprawl-01', (20.9, 14.3, 26.2, 19.2))
cut('ruin-c', 'C: Manufactorum Ruin', 1, RUIN, 'kt24-ao26-hivesprawl-01', (3.4, 2.6, 10.1, 6.2))
cut('ruin-d', 'D: Manufactorum Ruin', 1, RUIN, 'kt24-ao26-hivesprawl-01', (3.8, 15.7, 10.6, 19.2))
cut('corner-e', 'E: Ruin Corner', 1, '', 'kt24-ao26-hivesprawl-02', (1.8, 11.8, 4.1, 15.2))
cut('corner-f', 'F: Ruin Corner', 1, '', 'kt24-ao26-hivesprawl-02', (24.8, 6.7, 28.1, 9))
cut('corner-g', 'G: Ruin Corner', 1, '', 'kt24-ao26-hivesprawl-02', (17.7, 12.1, 21.2, 14.2))
cut('corner-h', 'H: Ruin Corner', 1, '', 'kt24-ao26-hivesprawl-04', (24.1, 1.7, 25.9, 3.9))
cut('capacitor', 'I: Capacitor Cluster', 1, 'Heavy', 'kt24-ao26-hivesprawl-01', (23.5, 7.2, 28.1, 10.4), centre=True)
cut('shrine', 'J: Generator Shrine', 1, 'Heavy, Electrified', 'kt24-ao26-hivesprawl-02', (16.6, 2.4, 19.6, 6.4))
cut('relay', 'K: Galvanic Relay', 2, '', 'kt24-ao26-hivesprawl-02', (23.5, 2.6, 28.6, 5))
cut('shock-array', 'L: Shock Array', 1, 'Electrified, Obscuring', 'kt24-ao26-hivesprawl-04', (18.9, 14.9, 20.8, 20.2), 90)
cut('barricade', 'M: Rockcrete Barricade', 2, '', 'kt24-ao26-hivesprawl-04', (7.9, .8, 9.5, 4.8), 90)

DEC = 'Bheta-Decima gantries and furnace, with '
kit('nekt-decima', 'Bheta-Decima: New England', 'New England Decima map pack v1.02', 'kt24', base='bheta-decima', community=True,
    credit='New England Kill Team: Zach D\u2019Andrea-Ward and Will York; map graphics by KTCards',
    note=DEC + 'the extra terrain of the New England pack.')
draw('container', 'G1: Container', 2, 'Heavy, Vantage', 2.4, 4.9)
draw('light', 'G2: Barrels', 2, 'Light', 2.1, .8, [('circle', GREY, [(.4, .4), .4]), ('circle', GREY, [(1.05, .4), .4]), ('circle', GREY, [(1.7, .4), .4])])
draw('heavy', 'G3: Crates', 4, 'Heavy', .9, 2.1)
kit('crit-decima', 'Bheta-Decima: Crit scatter', 'Can You Roll a Crit?, Hazardous Areas', 'kt21 kt24', base='bheta-decima', community=True,
    credit='Can You Roll a Crit?', note=DEC + 'the scatter terrain of the Can You Roll a Crit? pack.')
for i, nm, w, h, z in (('microgeneratorum', 'Microgeneratorum', 2, 1, '0.5'), ('inductor', 'Gaspshere Inductor', 2, 2, '1'),
                       ('engine', 'Reciprocating Engine', 3, 2, '1'), ('thermovents', 'Thermovents', 2, 2, '1'), ('converter', 'Rotary Converter', 4, 3, '1.5')):
    draw(i, nm, 1, z + '" tall', w, h)

kit('squad-games', 'Squad-Games tournament', 'Squad-Games Terrain Packet 2022', 'kt21 kt24', community=True, licence='CC BY 4.0',
    credit='Designed by Squad-Games - www.squad-games.net', note='Sizes as listed in the packet.')
draw('tower', 'Tower', 1, '3-4" tall', 4.5, 4.5, centre=True)
draw('container', 'Container', 2, '2.75-3" tall', 6.75, 2.25)
draw('bastion', 'Bastion', 4, '3-4" tall', 4.5, 2.5, outline=[(0, 0), (4.5, 0), (4.5, .9), (3, .9), (2.6, 1.3), (1.6, 1.3), (1.6, 2.5), (0, 2.5)])
draw('modular-wall', 'Modular Wall', 2, '5" tall', 4.5, .875)
draw('barrier-long', 'Long Barrier', 4, '1.25" tall', 4, .875)
draw('barrier-short', 'Short Barrier', 4, '1.25" tall', 2.5, .875)


def wall(w, pillars):
    s = [('line', WALL, [(0, .5), (w, .5)])] if pillars else None
    if not pillars:
        return dict(w=w, h=.25)
    return dict(w=w, h=1, shapes=s + [('poly', WALL, box(0, 0, 1, 1)), ('poly', WALL, box(w - 1, 0, w, 1))],
                outline=[(0, 0), (1, 0), (1, .38), (w - 1, .38), (w - 1, 0), (w, 0), (w, 1), (w - 1, 1), (w - 1, .62), (1, .62), (1, 1), (0, 1)])


GRID = 'Footprints only, measured on the maps: these walls stand on the board\u2019s own grid. Print as many as your map shows.'
kit('gallowdark', 'Gallowdark walls', 'Approved Ops 2024 maps', 'kt24 kt21', templates=True, note=GRID)
draw('long-pillars', 'Long Wall with Pillars', 2, 'A2, A4', **wall(8.6, 1))
draw('long', 'Long Wall', 2, 'A1, A3', **wall(6.6, 0))
draw('short-pillars', 'Short Wall with Pillars', 2, 'B3', **wall(4.8, 1))
draw('short', 'Short Wall', 2, 'B1, B2', **wall(2.8, 0))
kit('tomb-world', 'Tomb World', 'Killzone: Tomb World maps', 'kt24', templates=True, note=GRID)
draw('long-pillars', 'Long Wall with Pillars', 4, 'A2, A4', **wall(8.6, 1))
draw('long', 'Long Wall', 4, 'A1, A3', **wall(6.6, 0))
draw('short-pillars', 'Short Wall with Pillars', 4, 'B3, B4', **wall(4.8, 1))
draw('short', 'Short Wall', 4, 'B1, B2', **wall(2.8, 0))
draw('sarcophagus', 'C1: Sarcophagus', 1, '', 3.1, 2.4, outline=[(.6, 0), (2.5, 0), (3.1, .6), (3.1, 1.8), (2.5, 2.4), (.6, 2.4), (0, 1.8), (0, .6)])
draw('teleport-pad', 'T: Teleport Pad', 2, '', 2.4, 2.4, [('circle', GREY, [(1.2, 1.2), 1.2])])
for n, w, h in (('C2', 1.7, 2.4), ('C3', 1.8, 1.8), ('C4', 1.6, 1.6), ('C5', 1.4, 1.4)):
    draw(n.lower(), n + ': Debris', 1, '', w, h)
