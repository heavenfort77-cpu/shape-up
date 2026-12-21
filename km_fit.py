"""Fit a per-tube Kubelka-Munk model (3 channels) to the real Pigment colours in mix_real.json, to predict new recipes."""
import json, numpy as np, paint_styles as p
from scipy.optimize import least_squares
d = json.load(open('mix_real.json'))
names = [k for k in d if k in p.MIX and isinstance(p.MIX[k], list) and len(p.MIX[k]) == 8]
C = np.array([p.MIX[k] for k in names], float); C /= C.sum(1, keepdims=True)
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.clip(l, 0, 1) ** (1 / 2.4) - .055)
Y = lin(np.array([d[k][:3] for k in names]) / 255)
def R(x, C):
    K = np.exp(x[:24].reshape(8, 3)); S = np.exp(x[24:].reshape(8, 3))
    q = (C @ K) / (C @ S); return 1 + q - np.sqrt(q * q + 2 * q)
fit = least_squares(lambda x: (srgb(R(x, C)) - srgb(Y)).ravel(), np.zeros(48))
X = fit.x
def pred(rec): c = np.array(rec, float); c /= c.sum(); return (srgb(R(X, c[None]))[0] * 255).round().astype(int)
if __name__ == '__main__':
    err = np.abs(srgb(R(X, C)) - srgb(Y)) * 255; print('fit mean err', err.mean().round(1), 'max', err.max().round(0))
    for k in ('gold', 'gold_dk', 'gold_lt', 'shellgold', 'ochre', 'yellow'): print(k, p.MIX[k], pred(p.MIX[k]), d.get(k, [None])[:3])
