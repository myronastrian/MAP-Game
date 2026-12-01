import json, glob, html
G = '/tmp/claude-0/-home-user/2e0cb413-dde6-5f5a-a4d7-4b03004e0fb2/scratchpad/guide'
D = {}
for f in sorted(glob.glob(f'{G}/g*.py')): D.update(eval(open(f).read()))
L = json.load(open(f'{G}/list.json'))
THEMES = ["Weddings & Romance", "Diamonds & Jewelers", "Storybook & Fantasy", "Music & Merriment", "Trains, Coaches & Rockets", "Americana & Old Times"]
BGR = [(255, 196, 64), (64, 128, 255), (96, 230, 96), (220, 96, 255), (64, 220, 255), (255, 96, 128), (180, 255, 64)]
COL = ['#%02x%02x%02x' % (b[2], b[1], b[0]) for b in BGR]
DONE = {7122, 7146, 7174, 7220, 8414}
VERB = {'raise': 'raises and lowers'}; VERB.update(spin='spins in place', circle='circles round', twirl='twirls', oscillate='swings back and forth like a watch balance', turn='turns on its disc',
  scroll='scrolls past in a loop', slide='slides back and forth', swim='swims across', fly='flies in and out',
  nod='nods', bob='bobs up and down', bow='bows', pop='pops up', rise='rises and falls', climb='climbs up and down', pump='pumps',
  hammer='swings a hammer', sway='sways', rock='rocks', swing='swings', tip='tips', tilt='tilts', flap='flaps', buck='bucks',
  dance='dances', flutter='flutters', look='looks side to side', gallop='gallops in place', trot='trots in place', walk='walks in place',
  pedal='pedals', kick='kicks', rumble='shakes', shake='shakes', fence='fences', row='rows', crank='turns a crank', stir='stirs', saw='saws',
  strum='strums', paint='paints', polish='polishes', scrub='scrubs', whip='cracks a whip', wave='waves', spray='sprays', bowl='bowls',
  push='pushes', pull='pulls', aim='aims', flip='turns its page', open='opens and closes', press='presses down', peck='pecks', hop='hops',
  glow='glows and flickers', shimmer='shimmers', sparkle='sparkles', flash='flashes', twinkle='twinkles', blink='blinks', puff='puffs smoke',
  beat='beats the drum', breathe='breathes slowly', march='marches in place', ring='rings', dig='digs')
items = []
for b in L:
    mech, parts = D[b['id']]
    items.append(dict(id=b['id'], t=b['t'], m=b['m'], y=b['y'], th=b['th'], mech=mech, done=b['id'] in DONE,
                      p=[[lab, VERB.get(mot, mot)] for lab, *_, mot in parts]))
data = json.dumps(items, ensure_ascii=False)
page = open(f'{G}/tpl.html').read().replace('__DATA__', data).replace('__COLS__', json.dumps(COL)).replace('__THEMES__', json.dumps(THEMES)).replace('__N__', str(len(items)))
open(f'{G}/site/index.html', 'w').write(page); print(len(page))
