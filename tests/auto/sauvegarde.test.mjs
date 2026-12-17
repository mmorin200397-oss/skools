// Tranche 6 : sauvegarde, import, suppression du compte, mot de passe (DC-60 à DC-65). Sans réseau, données inventées.
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  etatDepuisDocs, sauvegardeDepuisEtat, lireSauvegarde, nomSauvegarde, nomCopieAvantImport, compterEvaluations, classeEnLigne, octets,
  lots, planImport, importer, supprimerCompte, messageMotDePasse, resultatOubli, MESSAGE_OUBLI, verifierPrenom,
  verifierPrenoms, verifierTailleFichier, ELEVES_MAX, borne,
} from "../../docs/js/logique.js";

const TEXTE_V1 = readFileSync(new URL("./jeux/sauvegarde-v1.json", import.meta.url), "utf8");
const V1 = JSON.parse(TEXTE_V1);
const NON_SKOOLS = "Ce fichier n'est pas une sauvegarde Skools.";
const fichier = (modif) => { const f = JSON.parse(TEXTE_V1); modif(f); return JSON.stringify(f); };
const sansIds = (etat) => {
  const ids = new Map(etat.eleves.map((e, i) => [e.id, i]));
  return {
    ...etat,
    eleves: etat.eleves.map(({ id, ...reste }) => reste),
    evals: Object.fromEntries(Object.entries(etat.evals).map(([id, ev]) => [ids.get(id), ev])),
  };
};

// ---------- Fichier, version 1 (DC-60) ----------
test("EG-10 : le fichier de sauvegarde version 1 (jeu figé) se lit sans perte", () => {
  const { etat, erreur } = lireSauvegarde(TEXTE_V1);
  assert.strictEqual(erreur, undefined);
  assert.deepStrictEqual(etat.classe, { nom: "Les Hiboux", annee: "2026-2027", niveaux: ["MS", "GS"] });
  assert.deepStrictEqual(etat.eleves.map(e => [e.prenom, e.niveau, e.niveauEnLigne]),
    [["Arthur", "MS", "MS"], ["Inès", null, null], ["Zoé", "GS", "GS"]], "Inès reste « à classer »");
  assert.ok(etat.eleves.every(e => /^import-\d+$/.test(e.id)), "identifiants provisoires");
  const zoe = etat.eleves.find(e => e.prenom === "Zoé").id;
  assert.deepStrictEqual(etat.evals[zoe], V1.eleves[0].evals, "évaluations d'un autre niveau et identifiant inconnu gardés");
  assert.deepStrictEqual(etat.planning, { "gs-langage-001": [9, 10], "ms-nombres-002": [] }, "mois vide gardé");
  assert.deepStrictEqual(etat.modifs, V1.classe.modifs);
  assert.deepStrictEqual(etat.masquees, ["gs-corps-003"]);
  assert.deepStrictEqual(etat.persos.map(p => [p.id, p.niveau, p.libelle]),
    [["perso_m4k2a1", "GS", "Dire une devinette au groupe"], ["gs-perso-m4k2b7", "GS", "Raconter une histoire à la marionnette"]], "par heure de création (choix 38)");
});

test("US-8.3 : télécharger puis réimporter redonne la même classe, aux identifiants près", () => {
  const depart = lireSauvegarde(TEXTE_V1).etat;
  const sauvegarde = sauvegardeDepuisEtat(depart, new Date("2026-12-16T10:00:00Z"));
  assert.strictEqual(sauvegarde.format, "skools-sauvegarde");
  assert.strictEqual(sauvegarde.version, 1);
  assert.strictEqual(sauvegarde.exporteLe, "2026-12-16T10:00:00.000Z");
  const texte = JSON.stringify(sauvegarde);
  assert.ok(!/creeLe|import-|uid|@/.test(texte), "ni date de création, ni identifiant, ni mail dans le fichier");
  assert.deepStrictEqual(sansIds(lireSauvegarde(texte).etat), sansIds(depart));
});

test("US-8.3 : une classe sans niveaux s'exporte sans le champ niveaux et se relit sans niveaux", () => {
  const etat = etatDepuisDocs({ classe: { nom: "", annee: "2026-2027" } }, [{ id: "a", prenom: "Léo", creeLe: 1 }]);
  const s = sauvegardeDepuisEtat(etat, new Date());
  assert.ok(!("niveaux" in s.classe));
  assert.deepStrictEqual(s.eleves, [{ prenom: "Léo", evals: {} }]);
  assert.strictEqual(lireSauvegarde(JSON.stringify(s)).etat.classe.niveaux, null);
});

test("DC-60 : nom du fichier skools-sauvegarde-AAAA-MM-JJ.json", () => {
  assert.strictEqual(nomSauvegarde(new Date(2026, 11, 6, 9)), "skools-sauvegarde-2026-12-06.json");
  assert.strictEqual(nomCopieAvantImport(new Date(2026, 11, 6, 9, 5)), "skools-copie-avant-import-2026-12-06-09h05.json", "choix 51");
});

test("Choix 41 : compte des évaluations notées, tous niveaux", () => {
  assert.strictEqual(compterEvaluations(lireSauvegarde(TEXTE_V1).etat), 4);
});

// ---------- Refus (DC-60) ----------
test("DC-60 : fichier de plus de 10 Mo refusé avant d'être lu", () => {
  assert.strictEqual(verifierTailleFichier(10 * 1024 * 1024), null);
  assert.strictEqual(verifierTailleFichier(10 * 1024 * 1024 + 1), "Ce fichier est trop gros pour une sauvegarde Skools.");
});

test("DC-60 : JSON illisible, autre format, version abîmée ou liste d'élèves absente : pas une sauvegarde Skools", () => {
  for (const texte of ["pas du json", "null", "[]", "42",
    fichier(f => { f.format = "autre"; }), fichier(f => { delete f.format; }),
    fichier(f => { f.version = 0; }), fichier(f => { f.version = 1.5; }), fichier(f => { f.version = "1"; }),
    fichier(f => { delete f.eleves; }), fichier(f => { f.eleves = {}; }), fichier(f => { f.classe = "x"; })]) {
    assert.deepStrictEqual(lireSauvegarde(texte), { erreur: NON_SKOOLS }, texte.slice(0, 40));
  }
});

test("DC-60 : une version plus récente demande de recharger la page", () => {
  assert.deepStrictEqual(lireSauvegarde(fichier(f => { f.version = 2; })),
    { erreur: "Cette sauvegarde vient d'une version plus récente de Skools. Recharge la page, puis réessaie." });
});

test("Choix 49 : 50 élèves passent, 51 sont refusés", () => {
  const eleves = n => Array.from({ length: n }, (_, i) => ({ prenom: "Élève " + i, evals: {} }));
  assert.strictEqual(lireSauvegarde(fichier(f => { f.eleves = eleves(50); })).etat.eleves.length, 50);
  assert.deepStrictEqual(lireSauvegarde(fichier(f => { f.eleves = eleves(51); })),
    { erreur: "Ce fichier a 51 élèves : une classe Skools en a 50 au plus." });
  assert.strictEqual(ELEVES_MAX, 50);
});

test("DC-60 : un prénom refusé refuse le fichier, en nommant l'élève", () => {
  const avec = p => lireSauvegarde(fichier(f => { f.eleves[1].prenom = p; }));
  assert.deepStrictEqual(avec("   "), { erreur: "Élève 2 : Indique le prénom de l'élève." });
  assert.deepStrictEqual(avec(42), { erreur: "Élève 2 : Indique le prénom de l'élève." });
  assert.deepStrictEqual(avec("x".repeat(41)), { erreur: "Élève 2 : 40 caractères au plus." });
  assert.deepStrictEqual(avec("\u0001"), { erreur: "Élève 2 : Le prénom contient un caractère invisible." });
});

test("DC-60 : un prénom à caractère de contrôle est refusé aussi à l'ajout (la base le refuse, mesuré)", () => {
  assert.strictEqual(verifierPrenom("Lé\u0007o").erreur, "Le prénom contient un caractère invisible.");
  assert.strictEqual(verifierPrenom("Léo").erreur, null);
  assert.match(verifierPrenoms("Léo\nA\u0001").erreur, /caractère invisible/);
});

test("Choix 49 : l'ajout d'élèves refuse ce qui dépasserait 50", () => {
  assert.deepStrictEqual(verifierPrenoms("Léo\nZoé", 48), { prenoms: ["Léo", "Zoé"], erreur: null });
  assert.deepStrictEqual(verifierPrenoms("Léo\nZoé\nInès", 48),
    { prenoms: [], erreur: "Ta classe a déjà 48 élèves : tu peux en ajouter encore 2, 50 au plus." });
  assert.deepStrictEqual(verifierPrenoms("Léo", 50), { prenoms: [], erreur: "Ta classe a déjà 50 élèves : c'est le maximum." });
  assert.deepStrictEqual(verifierPrenoms("Léo"), { prenoms: ["Léo"], erreur: null }, "sans nombre donné : 0 élève");
});

test("DC-60 : au-delà des bornes des règles (1 000 évaluations, mois, textes, masquées ; 200 compétences ajoutées), refus", () => {
  const table = (n, v) => Object.fromEntries(Array.from({ length: n }, (_, i) => ["gs-x-" + i, v]));
  const ev = { n: "acquis", d: "2026-12-10", h: [] };
  assert.ok(lireSauvegarde(fichier(f => { f.eleves[0].evals = table(1000, ev); })).etat);
  assert.deepStrictEqual(lireSauvegarde(fichier(f => { f.eleves[0].evals = table(1001, ev); })),
    { erreur: "Élève 1 : plus de 1 000 évaluations." });
  const limite = "Ce fichier dépasse les limites de Skools.";
  assert.deepStrictEqual(lireSauvegarde(fichier(f => { f.classe.planning = table(1001, [9]); })), { erreur: limite });
  assert.deepStrictEqual(lireSauvegarde(fichier(f => { f.classe.modifs = table(1001, { libelle: "a" }); })), { erreur: limite });
  assert.deepStrictEqual(lireSauvegarde(fichier(f => { f.classe.masquees = Object.keys(table(1001, 1)); })), { erreur: limite });
  assert.deepStrictEqual(lireSauvegarde(fichier(f => {
    f.classe.persos = Object.fromEntries(Array.from({ length: 201 }, (_, i) => ["gs-perso-" + i, { domaineId: "gs-langage", libelle: "a" }]));
  })), { erreur: limite });
});

test("DC-60 : une classe de plus de 1 000 000 octets est refusée (la base refuse un document de plus de 1 Mio)", () => {
  const modifs = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ["gs-x-" + String(i).padStart(4, "0"), { libelle: "l".repeat(400), exemple: "e".repeat(1500) }]));
  const ok = lireSauvegarde(fichier(f => { f.classe.modifs = modifs(470); }));
  assert.ok(ok.etat && octets(classeEnLigne(ok.etat)) < 1000000);
  assert.deepStrictEqual(lireSauvegarde(fichier(f => { f.classe.modifs = modifs(600); })),
    { erreur: "La classe de ce fichier est trop grosse pour Skools." });
});

test("DC-60 : clés interdites ignorées, prototype intact", () => {
  const texte = TEXTE_V1
    .replace('"gs-langage-001":{"n":"acquis"', '"__proto__":{"pollue":1},"a.b":{"n":"acquis","d":"2026-12-10","h":[]},"":{"n":"acquis","d":"x","h":[]},"__x__":{"n":"acquis","d":"x","h":[]},"gs-langage-001":{"n":"acquis"')
    .replace('"masquees":["gs-corps-003"]', '"masquees":["gs-corps-003","a/b","__proto__",""]')
    .replace('"planning":{', '"planning":{"__proto__":[9],"' + "x".repeat(101) + '":[1],');
  const lu = lireSauvegarde(texte);
  assert.ok(lu.etat, lu.erreur);
  const zoe = lu.etat.eleves.find(e => e.prenom === "Zoé").id;
  assert.deepStrictEqual(Object.keys(lu.etat.evals[zoe]).sort(), ["gs-inconnue-999", "gs-langage-001", "ms-nombres-002"]);
  assert.deepStrictEqual(lu.etat.masquees, ["gs-corps-003"]);
  assert.deepStrictEqual(Object.keys(lu.etat.planning).sort(), ["gs-langage-001", "ms-nombres-002"]);
  assert.strictEqual({}.pollue, undefined);
  assert.strictEqual(Object.getPrototypeOf(lu.etat.planning), Object.prototype);
  const persoAbime = lireSauvegarde(fichier(f => { f.classe.persos["gs-perso-zz"] = { domaineId: "x".repeat(101), libelle: "Abîmée" }; }));
  assert.ok(!persoAbime.etat.persos.some(p => p.id === "gs-perso-zz"), "domaineId de plus de 100 caractères : ignorée");
});

test("DC-60 : un texte piégé est gardé tel quel (l'affichage l'échappe)", () => {
  const piege = '<img src=x onerror="alert(1)">';
  const { etat } = lireSauvegarde(fichier(f => { f.eleves[0].prenom = piege.slice(0, 40); f.classe.classe.nom = piege; }));
  assert.ok(etat.eleves.some(e => e.prenom === piege.slice(0, 40)));
  assert.strictEqual(etat.classe.nom, piege);
});

// ---------- Lots et plan d'import (DC-61) ----------
test("DC-61 : lots sous 400 Ko et 100 écritures ; une écriture plus grosse part seule", () => {
  const ops = t => t.map((taille, i) => ({ i, taille }));
  assert.deepStrictEqual(lots(ops([150000, 150000, 150000, 50000])).map(l => l.map(o => o.i)), [[0, 1], [2, 3]]);
  assert.deepStrictEqual(lots(ops([100, 571000, 100])).map(l => l.map(o => o.i)), [[0], [1], [2]]);
  assert.deepStrictEqual(lots(ops(Array(250).fill(10))).map(l => l.length), [100, 100, 50]);
  assert.deepStrictEqual(lots([]), []);
});

test("DC-61 : plan d'import, phase 1 (suppressions puis classe) et phase 2 (créations)", () => {
  const etat = lireSauvegarde(TEXTE_V1).etat;
  let n = 0;
  const plan = planImport([{ id: "ancien1", taille: 1000 }, { id: "ancien2", taille: 1000 }], etat, () => "nouveau" + ++n);
  const p1 = plan.phase1.flat();
  assert.deepStrictEqual(p1.slice(0, 2).map(o => [o.doc, o.id, o.supprimer]), [["eleve", "ancien1", true], ["eleve", "ancien2", true]]);
  assert.strictEqual(plan.phase1.at(-1).length, 1, "la classe part dans son propre lot, après les suppressions");
  const classe = plan.phase1.at(-1)[0];
  assert.strictEqual(classe.doc, "classe");
  assert.deepStrictEqual(classe.remplacer, classeEnLigne(etat));
  assert.deepStrictEqual(classe.remplacer.niveaux, ["MS", "GS"]);
  const creations = plan.phase2.flat();
  assert.deepStrictEqual(creations.map(o => [o.id, o.creer.prenom, o.creer.niveau]),
    [["nouveau1", "Arthur", "MS"], ["nouveau2", "Inès", undefined], ["nouveau3", "Zoé", "GS"]]);
  assert.ok(!("niveau" in creations[1].creer), "élève à classer : pas de champ niveau");
  assert.deepStrictEqual(creations[2].creer.evals, V1.eleves[0].evals);
});

test("DC-61 : une classe sans niveaux dans le fichier supprime le champ niveaux en ligne", () => {
  const etat = lireSauvegarde(fichier(f => { delete f.classe.niveaux; })).etat;
  assert.strictEqual(planImport([], etat, () => "x").phase1.at(-1)[0].remplacer.niveaux, null);
});

// ---------- Séquence d'import (DC-61), étapes simulées ----------
function etapesImport(reglages = {}) {
  const journal = [];
  const e = {
    journal,
    copier: (lu) => { journal.push("copie"); e.copie = lu; },
    attendreEnvois: () => { journal.push("attente"); return reglages.envoisBloques ? new Promise(() => {}) : Promise.resolve(); },
    lireServeur: async () => { journal.push("lecture"); if (reglages.lectureEchoue) throw new Error("réseau"); return { classeExiste: reglages.classeAbsente ? false : true, classe: reglages.classeAbsente ? null : { classe: { nom: "Serveur" } }, eleves: [{ id: "s1", prenom: "Ajouté ailleurs", evals: {} }, { id: "s2", prenom: "Connu", evals: {} }] }; },
    elevesAppareil: () => [{ id: "s2", taille: 2000 }, { id: "local", taille: 500 }],
    envoyer: (ops) => {
      const phase = ops[0].creer ? 2 : 1;
      journal.push("envoi" + phase + ":" + ops.map(o => o.id ?? o.doc).join(","));
      if (reglages.refus === phase) return Promise.reject(new Error("refusé"));
      if (reglages.delai === phase) return new Promise(() => {});
      return Promise.resolve();
    },
    nouvelId: (() => { let n = 0; return () => "n" + ++n; })(),
    borne: (p, ms) => Promise.race([p, new Promise((_, non) => setTimeout(() => non({ delai: ms }), 5))]),
  };
  return e;
}
const etatImporte = () => lireSauvegarde(TEXTE_V1).etat;

test("Choix 48, 50 et DC-61 : lecture sur le serveur, copie de ce qu'il rend, phase 1 attendue, puis créations", async () => {
  const e = etapesImport();
  assert.deepStrictEqual(await importer(etatImporte(), e), { ok: true, message: "Sauvegarde importée : 3 élèves." });
  assert.deepStrictEqual(e.journal, ["attente", "lecture", "copie", "envoi1:s1", "envoi1:s2,local", "envoi1:classe", "envoi2:n1,n2,n3"], "s1, inconnu de l'appareil, part seul");
  // M1 : l'élève ajouté sur un autre appareil, que celui-ci n'a pas encore reçu, est dans la copie avant d'être supprimé.
  assert.strictEqual(e.copie.format, "skools-sauvegarde", "copier reçoit le fichier de sauvegarde (DC-61)");
  assert.deepStrictEqual(e.copie.eleves.map(x => x.prenom).sort(), ["Ajouté ailleurs", "Connu"]);
  assert.strictEqual(e.copie.classe.classe.nom, "Serveur");
});

test("US-8.3 : un seul élève importé s'écrit au singulier", async () => {
  const etat = etatImporte();
  etat.eleves = etat.eleves.slice(0, 1);
  assert.deepStrictEqual(await importer(etat, etapesImport()), { ok: true, message: "Sauvegarde importée : 1 élève." });
});

test("Choix 48 : si la copie de la classe actuelle ne se télécharge pas, rien n'est écrit", async () => {
  const e = etapesImport();
  e.copier = () => { e.journal.push("copie ratée"); return false; };
  assert.deepStrictEqual(await importer(etatImporte(), e),
    { ok: false, message: "La copie de ta classe actuelle n'a pas pu être téléchargée. Rien n'a changé." });
  assert.deepStrictEqual(e.journal, ["attente", "lecture", "copie ratée"]);
});

test("DC-61 : réseau absent avant de commencer : rien n'a changé", async () => {
  for (const r of [{ envoisBloques: true }, { lectureEchoue: true }]) {
    const e = etapesImport(r);
    assert.deepStrictEqual(await importer(etatImporte(), e), { ok: false, message: "Il faut du réseau pour importer. Rien n'a changé." });
    assert.ok(!e.journal.some(l => l.startsWith("envoi") || l === "copie"), "ni copie ni envoi sans réseau (choix 50)");
  }
});

test("DC-61 et choix 46 : classe absente du serveur : rien n'est écrit", async () => {
  const e = etapesImport({ classeAbsente: true });
  assert.deepStrictEqual(await importer(etatImporte(), e),
    { ok: false, message: "Ta classe n'existe pas encore sur le serveur. Recharge la page, puis réessaie. Rien n'a changé." });
  assert.ok(!e.journal.some(l => l.startsWith("envoi")));
});

test("DC-61 : délai ou refus en phase 1 : aucune création n'est confiée", async () => {
  const d = etapesImport({ delai: 1 });
  assert.deepStrictEqual(await importer(etatImporte(), d), { ok: false,
    message: "L'import attend le réseau. Les élèves du fichier ne sont pas encore créés : quand le réseau revient, importe de nouveau le même fichier." });
  assert.ok(!d.journal.some(l => l.startsWith("envoi2")));
  const r = etapesImport({ refus: 1 });
  assert.deepStrictEqual(await importer(etatImporte(), r), { ok: false,
    message: "L'import n'a pas pu se terminer. Importe de nouveau le même fichier : ta classe actuelle est dans tes téléchargements." });
  assert.ok(!r.journal.some(l => l.startsWith("envoi2")));
});

test("DC-61 : délai ou refus en phase 2", async () => {
  assert.deepStrictEqual(await importer(etatImporte(), etapesImport({ delai: 2 })), { ok: false,
    message: "L'import attend le réseau. Il se terminera seul au retour du réseau, même si tu fermes l'appli." });
  assert.deepStrictEqual(await importer(etatImporte(), etapesImport({ refus: 2 })), { ok: false,
    message: "L'import n'a pas pu se terminer. Importe de nouveau le même fichier : ta classe actuelle est dans tes téléchargements." });
});

test("DC-61 : un élève du serveur inconnu de l'appareil compte 600 Ko (il part seul)", async () => {
  const plan = planImport([{ id: "inconnu" }, { id: "connu", taille: 1000 }, { id: "connu2", taille: 1000 }], etatImporte(), () => "x");
  assert.deepStrictEqual(plan.phase1.map(l => l.map(o => o.id ?? o.doc)), [["inconnu"], ["connu", "connu2"], ["classe"]]);
});

// ---------- Suppression du compte (DC-62), étapes simulées ----------
function etapesSuppression(reglages = {}) {
  const journal = [];
  let serveur = reglages.serveur ?? [{ id: "a" }, { id: "b" }];
  let lectures = 0;
  return {
    journal,
    reauthentifier: async () => { journal.push("reauth"); if (reglages.mdpFaux) throw { code: "auth/wrong-password" }; },
    attendreEnvois: () => { journal.push("attente"); return reglages.envoisBloques ? new Promise(() => {}) : Promise.resolve(); },
    lireServeur: async () => {
      lectures++;
      journal.push("lecture");
      if (reglages.apparait && lectures === reglages.apparait) serveur = [...serveur, { id: "tard" }];
      return { classeExiste: true, eleves: serveur };
    },
    elevesAppareil: () => [],
    envoyer: (ops) => {
      journal.push("envoi:" + ops.map(o => o.id ?? o.doc).join(","));
      if (reglages.refus) return Promise.reject(new Error("refusé"));
      if (reglages.delai) return new Promise(() => {});
      if (!reglages.recree) serveur = serveur.filter(s => !ops.some(o => o.id === s.id));
      return Promise.resolve();
    },
    retirerMarque: () => journal.push("marque"),
    supprimerUtilisateur: async () => { journal.push("compte"); if (reglages.compteEchoue) throw new Error("réseau"); },
    effacerAppareil: () => journal.push("effacer"),
    borne: (p, ms) => Promise.race([p, new Promise((_, non) => setTimeout(() => non({ delai: ms }), 5))]),
  };
}

test("US-8.2 : élèves, puis marque, puis classe, relecture, compte, appareil, dans cet ordre", async () => {
  const e = etapesSuppression();
  assert.deepStrictEqual(await supprimerCompte(e), { ok: true });
  assert.deepStrictEqual(e.journal, ["reauth", "attente", "lecture", "envoi:a", "envoi:b", "lecture", "marque", "envoi:classe", "lecture", "compte", "effacer"]);
});

test("US-8.2 : un élève apparu pendant la suppression est supprimé aussi, avant et après la classe", async () => {
  const e = etapesSuppression({ apparait: 2 });
  assert.deepStrictEqual(await supprimerCompte(e), { ok: true });
  assert.deepStrictEqual(e.journal.filter(l => l.startsWith("envoi")), ["envoi:a", "envoi:b", "envoi:tard", "envoi:classe"]);
  const f = etapesSuppression({ apparait: 3 });
  assert.deepStrictEqual(await supprimerCompte(f), { ok: true });
  assert.deepStrictEqual(f.journal.slice(-6), ["envoi:classe", "lecture", "envoi:tard", "lecture", "compte", "effacer"]);
});

test("US-8.2 : mot de passe faux : rien n'est supprimé", async () => {
  const e = etapesSuppression({ mdpFaux: true });
  assert.deepStrictEqual(await supprimerCompte(e), { etape: "mot de passe", message: "Mot de passe incorrect." });
  assert.deepStrictEqual(e.journal, ["reauth"]);
});

test("US-8.2 : réseau absent avant de commencer : rien n'est supprimé, la marque reste", async () => {
  const e = etapesSuppression({ envoisBloques: true });
  assert.deepStrictEqual(await supprimerCompte(e), { etape: "réseau", message: "Il faut du réseau pour supprimer ton compte. Rien n'a été supprimé." });
  assert.ok(!e.journal.includes("marque") && !e.journal.some(l => l.startsWith("envoi")));
});

test("US-8.2 : délai pendant les envois : le message dit que la suppression attend le réseau ; la marque reste", async () => {
  const e = etapesSuppression({ delai: true });
  assert.deepStrictEqual(await supprimerCompte(e), { etape: "données", message: "La suppression attend le réseau. Une partie de ta classe sera peut-être supprimée quand il reviendra. Touche de nouveau « Supprimer définitivement » à ce moment-là." });
  assert.ok(!e.journal.includes("marque") && !e.journal.includes("compte"));
});

// Cause des 49 élèves restés en ligne (VERIFICATIONS, tranche 6) : un script de mesure supprimait tout en un envoi.
test("US-8.2 : classe de 50 gros élèves (volume EG-1) : envois sous 400 Ko, compte supprimé seulement quand plus rien ne reste", async () => {
  const gros = Array.from({ length: 50 }, (_, i) => ({ id: "g" + i }));
  // L'appareil connaît la taille de chaque élève, et le perd de vue dès qu'il est supprimé (comme le cache local).
  const surAppareil = (x) => {
    const partis = new Set();
    const envoyer = x.envoyer;
    x.envoyer = ops => { ops.forEach(o => o.supprimer && partis.add(o.id)); return envoyer(ops); };
    x.elevesAppareil = () => gros.filter(g => !partis.has(g.id)).map(g => ({ id: g.id, taille: 156000 }));
    return x;
  };
  const e = surAppareil(etapesSuppression({ serveur: gros }));
  assert.deepStrictEqual(await supprimerCompte(e), { ok: true });
  const envois = e.journal.filter(l => l.startsWith("envoi:g")).map(l => l.slice(6).split(","));
  assert.deepStrictEqual(envois.flat().sort(), gros.map(g => g.id).sort(), "les 50 élèves partent");
  assert.ok(envois.every(lot => lot.length * 156000 <= 400000), "chaque envoi reste sous 400 Ko");
  // Un envoi refusé au milieu : le compte reste, rien n'est perdu de vue.
  let n = 0;
  const f = etapesSuppression({ serveur: gros });
  const envoyer = f.envoyer;
  f.envoyer = ops => (++n === 10 ? Promise.reject(new Error("Transaction too big")) : envoyer(ops));
  surAppareil(f);
  assert.deepStrictEqual(await supprimerCompte(f), { etape: "données", message: "La suppression n'a pas pu se terminer. Vérifie le réseau, puis réessaie." });
  assert.ok(!f.journal.includes("compte") && !f.journal.includes("marque"));
});

test("US-8.2 : envoi refusé, ou liste jamais vide après 3 tours : le compte reste", async () => {
  const echec = { etape: "données", message: "La suppression n'a pas pu se terminer. Vérifie le réseau, puis réessaie." };
  const r = etapesSuppression({ refus: true });
  assert.deepStrictEqual(await supprimerCompte(r), echec);
  const t = etapesSuppression({ recree: true });
  assert.deepStrictEqual(await supprimerCompte(t), echec);
  assert.strictEqual(t.journal.filter(l => l.startsWith("envoi")).length, 6, "3 tours de 2 élèves");
  assert.ok(!t.journal.includes("marque") && !t.journal.includes("compte"));
});

test("US-8.2 : compte pas supprimé après les données : message, et l'appareil n'est pas effacé", async () => {
  const e = etapesSuppression({ compteEchoue: true });
  assert.deepStrictEqual(await supprimerCompte(e), { etape: "compte",
    message: "Tes données sont supprimées, mais pas ton compte. Vérifie le réseau, puis touche de nouveau « Supprimer définitivement »." });
  assert.ok(!e.journal.includes("effacer"));
});

// ---------- Mot de passe (DC-62, DC-64) ----------
test("Choix 41 : réauthentification, mot de passe faux dit tel quel ; autres erreurs, messages connus", () => {
  for (const code of ["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"]) assert.strictEqual(messageMotDePasse(code), "Mot de passe incorrect.");
  assert.strictEqual(messageMotDePasse("auth/network-request-failed"), "Pas de connexion internet");
});

test("Choix 44 : mot de passe oublié, même message que le compte existe ou non, en information", () => {
  assert.strictEqual(MESSAGE_OUBLI, "Si un compte existe pour cette adresse, un mail vient de partir. Regarde aussi dans les courriers indésirables.");
  assert.deepStrictEqual(resultatOubli(null), { info: true, texte: MESSAGE_OUBLI });
  assert.deepStrictEqual(resultatOubli("auth/user-not-found"), { info: true, texte: MESSAGE_OUBLI });
  assert.deepStrictEqual(resultatOubli("auth/invalid-email"), { info: false, texte: "Cette adresse mail n'est pas valide." });
});

test("DC-61 : borne rend la réponse, rompt comme la promesse, ou rompt avec { delai } passé le délai", async () => {
  assert.strictEqual(await borne(Promise.resolve(3), 50), 3);
  await assert.rejects(borne(Promise.reject(new Error("refusé")), 50), /refusé/);
  await assert.rejects(borne(new Promise(() => {}), 10), x => x.delai === true);
});
