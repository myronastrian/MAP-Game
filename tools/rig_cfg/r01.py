{
  7220: dict(name='Scooter Honeymoon', parts=[
    dict(n='ride', pts=[(0.3, 0.6), (0.62, 0.55), (0.42, 0.45), (0.52, 0.47), (0.45, 0.3), (0.7, 0.55)], neg=[(0.45, 0.72), (0.2, 0.4)], sub=['veil', 'wf', 'wb'], pivot=(0.45, 0.66), amp=0.012, freq=1.6, bob=0.006, bph=0.25),
    dict(n='veil', pts=[(0.62, 0.33), (0.7, 0.36)], neg=[(0.52, 0.47)], parent='ride', pivot=(0.5, 0.25), amp=0.07, freq=0.9),
    dict(n='wf', pts=[(0.245, 0.61)], box=(0.2, 0.55, 0.3, 0.665), parent='ride', speed=-5),
    dict(n='wb', pts=[(0.585, 0.625)], box=(0.54, 0.56, 0.635, 0.67), parent='ride', speed=-5),
  ]),
}
