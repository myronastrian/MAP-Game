{
  7122: dict(name='Bicycle Built For Two',
    scroll=[dict(rect=(0.288, 0.125, 0.722, 0.475), v=0.035, r=0.02, holes_of=['lady', 'man'])],
    parts=[
    dict(n='wf', sub=['lady', 'legL'], pts=[(0.25, 0.66), (0.37, 0.66)], box=(0.235, 0.58, 0.39, 0.75), spokes=1, wc=(0.312, 0.667, 0.074), arange=(180, 360), pct=88, sw=3, grow=0, speed=-3.4),
    dict(n='wr', sub=['man', 'legR'], pts=[(0.61, 0.66), (0.75, 0.66)], box=(0.6, 0.58, 0.76, 0.75), spokes=1, wc=(0.68, 0.665, 0.074), arange=(180, 360), pct=88, sw=3, grow=0, speed=-3.4),
    dict(n='lady', pts=[(0.48, 0.44), (0.5, 0.36)], box=(0.40, 0.31, 0.535, 0.6), neg=[(0.6, 0.45), (0.45, 0.3)], sub=['legL'], pivot=(0.46, 0.55), amp=0.018, freq=0.54, bob=0.004),
    dict(n='legL', pts=[(0.44, 0.58), (0.45, 0.62)], box=(0.42, 0.53, 0.49, 0.66), neg=[(0.47, 0.48)], parent='lady', pivot=(0.445, 0.555), amp=0.28, freq=0.54),
    dict(n='man', pts=[(0.64, 0.44), (0.655, 0.36)], box=(0.555, 0.3, 0.7, 0.6), neg=[(0.48, 0.45), (0.62, 0.3)], sub=['legR'], pivot=(0.6, 0.55), amp=0.018, freq=0.54, ph=0.5, bob=0.004),
    dict(n='legR', pts=[(0.585, 0.58), (0.59, 0.62)], box=(0.56, 0.53, 0.63, 0.67), neg=[(0.63, 0.47)], parent='man', pivot=(0.59, 0.555), amp=0.28, freq=0.54, ph=0.5),
  ]),
}
