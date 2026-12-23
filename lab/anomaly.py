"""Offline novelty detection on fictional seven-day authentication windows."""
from math import ceil, dist
from statistics import mean, median, pstdev

# Failed sign-ins, sign-ins outside shift, new devices. No directory data.
BASE = [(0,0,0),(1,0,0),(2,0,0),(0,1,0),(1,1,0),(2,1,0),
        (0,0,1),(1,0,1),(2,0,1),(0,1,1),(1,1,1),(2,1,1),
        (3,0,0),(3,1,0),(0,2,0),(1,2,0),(2,2,0),(3,2,0),
        (0,2,1),(1,2,1),(2,2,1),(3,0,1),(3,1,1),(3,2,1)]
WINDOWS = {"REQ-0104":(9,5,2), "REQ-0105":(3,8,3), "REQ-0106":(0,0,0),
           "REQ-0107":(1,1,1), "REQ-0108":(2,0,0)}
FEATURES = ["Falhas de login","Acessos fora do turno","Novos dispositivos"]


def report(base=BASE, windows=WINDOWS):
    scales = [pstdev(col) or 1 for col in zip(*base)]
    def scaled(row):
        return [x/s for x,s in zip(row,scales,strict=True)]
    def score(row, refs):
        point=scaled(row)
        return mean(sorted(dist(point,scaled(ref)) for ref in refs)[:3])
    calibration=sorted(score(row,base[:i]+base[i+1:]) for i,row in enumerate(base))
    limit=calibration[ceil(.95*len(base))-1]
    results={}
    for key,row in windows.items():
        value=score(row,base)
        results[key]=dict(score=round(value,3),flagged=value>limit,observed=row)
    return dict(model="knn-distance-v1", synthetic=True, days=7, k=3, samples=len(base),
                threshold=round(limit,3), features=FEATURES,
                baseline=[median(col) for col in zip(*base)],results=results)
