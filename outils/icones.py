# Dessine les icônes de Skools (tranche 7, DC-76) : une page de cahier Seyès, marge rose, coche bleu encre.
# Python seul, sans bibliothèque. Lancer depuis la racine du projet : python outils/icones.py
# Puis : node outils/version-sw.mjs (les icônes font partie de l'empreinte).
import math
import os
import struct
import zlib

DOSSIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs", "icones")

FEUILLE = (255, 255, 255)
REGLURE = (196, 206, 232)
MARGE = (226, 140, 148)
ENCRE = (28, 40, 86)
SUR = 4  # sous-échantillons par côté de pixel (anticrénelage)


def png(chemin, largeur, pixels):
    """Écrit un PNG RGBA 8 bits. pixels : liste de lignes de tuples (r, g, b, a)."""
    brut = b"".join(b"\x00" + bytes(c for p in ligne for c in p) for ligne in pixels)
    def bloc(type_, donnees):
        return struct.pack(">I", len(donnees)) + type_ + donnees + struct.pack(">I", zlib.crc32(type_ + donnees) & 0xFFFFFFFF)
    entete = struct.pack(">IIBBBBB", largeur, largeur, 8, 6, 0, 0, 0)
    with open(chemin, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", entete) + bloc(b"IDAT", zlib.compress(brut, 9)) + bloc(b"IEND", b""))


def distance_segment(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def dans_coins_arrondis(x, y, rayon):
    """x, y en fraction de la taille ; vrai si le point est dans le carré aux coins arrondis."""
    cx = min(max(x, rayon), 1 - rayon)
    cy = min(max(y, rayon), 1 - rayon)
    return math.hypot(x - cx, y - cy) <= rayon


def couleur(x, y, arrondi, echelle):
    """Couleur d'un point (x, y en fraction de la taille). echelle < 1 resserre le dessin au centre (zone sûre)."""
    if arrondi and not dans_coins_arrondis(x, y, 0.18):
        return None
    u = 0.5 + (x - 0.5) / echelle
    v = 0.5 + (y - 0.5) / echelle
    c = FEUILLE
    if any(abs(v - k / 7) < 0.007 for k in range(1, 7)):
        c = REGLURE
    if abs(u - 0.24) < 0.012:
        c = MARGE
    coche = ((0.34, 0.52), (0.48, 0.67), (0.75, 0.33))
    if min(distance_segment(u, v, *coche[0], *coche[1]), distance_segment(u, v, *coche[1], *coche[2])) < 0.055:
        c = ENCRE
    return c


def dessiner(taille, arrondi, echelle):
    lignes = []
    for j in range(taille):
        ligne = []
        for i in range(taille):
            somme = [0, 0, 0]
            couverts = 0
            for sj in range(SUR):
                for si in range(SUR):
                    c = couleur((i + (si + 0.5) / SUR) / taille, (j + (sj + 0.5) / SUR) / taille, arrondi, echelle)
                    if c is not None:
                        couverts += 1
                        for k in range(3):
                            somme[k] += c[k]
            if couverts:
                ligne.append(tuple(round(s / couverts) for s in somme) + (round(255 * couverts / (SUR * SUR)),))
            else:
                ligne.append((0, 0, 0, 0))
        lignes.append(ligne)
    return lignes


if __name__ == "__main__":
    os.makedirs(DOSSIER, exist_ok=True)
    # « any » : coins arrondis ; Apple et « maskable » : carré plein (le système découpe lui-même),
    # dessin resserré pour rester dans la zone sûre (cercle de 80 % au centre).
    for nom, taille, arrondi, echelle in [
        ("icone-192.png", 192, True, 1.0),
        ("icone-512.png", 512, True, 1.0),
        ("icone-maskable-512.png", 512, False, 0.8),
        ("icone-apple-180.png", 180, False, 0.9),
    ]:
        png(os.path.join(DOSSIER, nom), taille, dessiner(taille, arrondi, echelle))
        print(nom)
