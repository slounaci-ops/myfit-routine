#!/usr/bin/env python3
"""Calculs de l'étude : champ magnétique, courant nécessaire et plafond réglementaire à 13,56 MHz.

Modèle idéal : boucle circulaire, carte coaxiale, air libre. La réalité est toujours moins bonne.
"""
from math import pi, sqrt

H_MIN = 1.5  # A/m, champ minimal garanti par l'ISO/IEC 14443-2 pour une carte de classe 1
K = 2 * pi * 13.56e6 / 299_792_458


def field(ampere_turns, radius, x):
    return ampere_turns * radius**2 / (2 * (radius**2 + x**2) ** 1.5)


def ampere_turns(radius, x):
    return H_MIN / field(1, radius, x)


def max_moment(limit_dbua, d=10.0):
    """Moment magnétique (A.m²) qui atteint la limite à d mètres, dans la pire orientation."""
    h = 10 ** (limit_dbua / 20) * 1e-6
    kr = K * d
    coaxial = sqrt(1 + kr**2) / (2 * pi * d**3)
    coplanar = sqrt(1 - kr**2 + kr**4) / (4 * pi * d**3)
    return h / max(coaxial, coplanar)


print("Ampères-tours pour 1,5 A/m à la distance x")
xs = (0.02, 0.05, 0.10, 0.15, 0.25, 0.35)
print("rayon   " + "".join(f"{x*100:7.0f}cm" for x in xs))
for r in (0.02, 0.04, 0.075, 0.10, 0.20):
    print(f"{r*100:4.1f} cm " + "".join(f"{ampere_turns(r, x):9.2f}" for x in xs))

print("\nDistance maximale à 1,5 A/m en respectant la limite d'émission à 10 m")
for limit in (42, 60):
    m = max_moment(limit)
    row = []
    for r in (0.0, 0.075, 0.20):
        d2 = (m / (2 * pi * H_MIN)) ** (2 / 3) - r**2
        row.append(f"r={r*100:.1f} cm : {sqrt(d2)*100:.0f} cm" if d2 > 0 else f"r={r*100:.1f} cm : -")
    print(f"{limit} dBµA/m (moment {m:.2f} A.m²)  " + "   ".join(row))
