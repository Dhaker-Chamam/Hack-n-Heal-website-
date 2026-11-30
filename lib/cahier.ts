/**
 * The medical cahier des charges (public/cahier-des-charges-2026.pdf): its three tracks and the two annexes
 * that teams fill in on the site. Field keys are stored in hnh.team_annex.data: rename one and old answers vanish.
 */

export const CAHIER_PDF = "/cahier-des-charges-2026.pdf";

export const TRACKS = [
  {
    value: "cancer",
    label: "Cancérologie",
    question:
      "Comment l'IA peut-elle améliorer le parcours en cancérologie, de la sensibilisation au suivi en rémission, sans remplacer le jugement clinique ?",
    axes: [
      "Sensibilisation, dépistage et diagnostic précoce",
      "Parcours thérapeutique et surveillance des effets indésirables",
      "Rémission et suivi",
    ],
  },
  {
    value: "systemique",
    label: "Maladies systémiques et diabète",
    question:
      "Comment l'IA peut-elle rendre plus visibles les difficultés vécues par les patients, faciliter leur prise en charge et améliorer le suivi des recommandations médicales ?",
    axes: [
      "Surveillance clinique et charge symptomatique",
      "Prise en charge et compréhension des traitements",
      "Règles hygiéno-diététiques (RHD)",
    ],
  },
  {
    value: "acces",
    label: "Accès aux soins et coordination",
    question:
      "Comment l'IA peut-elle faciliter l'accès à une prise en charge adaptée et la continuité du parcours, dans le respect des responsabilités médicales et du secret médical ?",
    axes: ["Suggestion personnalisée et accès facilité aux soins", "Continuité des soins et accompagnement"],
  },
] as const;

export const AXIS_LETTERS = ["A", "B", "C"] as const;
export const FUNCTION_STATES = ["Satisfaite", "Partielle", "Simulée", "Non satisfaite"] as const;

export type AnnexKey = "A" | "B";

/** line: one line; text: a paragraph; table: cells typed as text (a column with options is a select). */
export type AnnexField =
  | { kind: "line"; key: string; label: string; hint?: string }
  | { kind: "text"; key: string; label: string; hint?: string }
  | { kind: "track"; key: "track"; label: string; axes: boolean }
  | {
      kind: "table";
      key: string;
      label?: string;
      hint?: string;
      columns: { label: string; options?: readonly string[] }[];
      /** a label per row, or a number of unlabelled rows */
      rows: readonly string[] | number;
    };

export type AnnexSection = { title: string; intro?: string; fields: AnnexField[] };

export const ANNEXES: Record<AnnexKey, { title: string; window: "submit_idea" | "submit_medical"; intro: string; sections: AnnexSection[] }> = {
  A: {
    title: "Annexe A · Soumission des idées",
    window: "submit_idea",
    intro: "Présentez votre problème, le vécu de vos utilisateurs et la valeur de votre idée. Aucun développement n'est exigé à ce stade.",
    sections: [
      {
        title: "01 / Le problème en 5W",
        intro: "Décrivez le problème actuel du point de vue de l'usager. Répondez aux six questions puis formulez une phrase de synthèse.",
        fields: [
          { kind: "track", key: "track", label: "Track", axes: false },
          { kind: "text", key: "qui", label: "Qui ?", hint: "Qui rencontre le problème ?" },
          { kind: "text", key: "quoi", label: "Quoi ?", hint: "Quelle difficulté ?" },
          { kind: "text", key: "ou", label: "Où ?", hint: "Dans quel contexte ?" },
          { kind: "text", key: "quand", label: "Quand ?", hint: "Quand et à quelle fréquence ?" },
          { kind: "text", key: "pourquoi", label: "Pourquoi ?", hint: "Pourquoi est-ce important ?" },
          { kind: "text", key: "aujourdhui", label: "Aujourd'hui", hint: "Comment fait-il actuellement ?" },
          {
            kind: "text",
            key: "enonce",
            label: "Notre énoncé du problème",
            hint: "[Qui] a besoin de [quoi] parce que [pourquoi], mais aujourd'hui [obstacle].",
          },
        ],
      },
      {
        title: "02 / Arbre à problèmes",
        intro:
          "Placez le problème au centre. Identifiez ses conséquences et ses causes, puis choisissez une cause prioritaire. Séparez les faits des hypothèses.",
        fields: [
          { kind: "text", key: "consequence_1", label: "Conséquence 1" },
          { kind: "text", key: "consequence_2", label: "Conséquence 2" },
          { kind: "text", key: "consequence_3", label: "Conséquence 3" },
          { kind: "text", key: "probleme_central", label: "Tronc / problème central" },
          { kind: "text", key: "cause_1", label: "Cause 1", hint: "Fait ou hypothèse à vérifier" },
          { kind: "text", key: "cause_2", label: "Cause 2", hint: "Fait ou hypothèse à vérifier" },
          { kind: "text", key: "cause_3", label: "Cause 3", hint: "Fait ou hypothèse à vérifier" },
          { kind: "text", key: "cause_prioritaire", label: "Cause prioritaire" },
          { kind: "text", key: "pourquoi_choix", label: "Pourquoi ce choix ?" },
        ],
      },
      {
        title: "03 / Carte d'empathie",
        intro: "Décrivez ce que vit un utilisateur précis. Distinguez les observations des interprétations et n'inventez aucun entretien.",
        fields: [
          { kind: "line", key: "utilisateur", label: "Utilisateur principal" },
          { kind: "text", key: "dit", label: "Dit", hint: "Ses mots et ses phrases" },
          { kind: "text", key: "pense", label: "Pense", hint: "Ce qu'il peut garder pour lui" },
          { kind: "text", key: "fait", label: "Fait", hint: "Ses actions et habitudes" },
          { kind: "text", key: "ressent", label: "Ressent", hint: "Ses émotions" },
          { kind: "text", key: "douleurs", label: "Douleurs", hint: "Frustrations, craintes et obstacles" },
          { kind: "text", key: "gains", label: "Gains", hint: "Ce qu'il espère" },
        ],
      },
      {
        title: "04 / Parcours usager",
        intro:
          "Décrivez cinq étapes du parcours actuel et indiquez le moment où la difficulté apparaît. Ne décrivez pas les écrans de votre future solution.",
        fields: [
          { kind: "line", key: "situation", label: "Situation" },
          {
            kind: "table",
            key: "parcours",
            columns: ["Étape 1", "Étape 2", "Étape 3", "Étape 4", "Étape 5"].map((label) => ({ label })),
            rows: ["Ce qu'il fait", "Ce qu'il pense", "Ce qu'il ressent", "Ce qui coince"],
          },
        ],
      },
      {
        title: "05 / Proposition de valeur",
        intro:
          "Complétez d'abord le profil utilisateur, puis la carte de valeur. Reliez chaque élément proposé à un besoin identifié.",
        fields: [
          { kind: "text", key: "taches", label: "Profil utilisateur · Tâches", hint: "Ce qu'il veut accomplir" },
          { kind: "text", key: "profil_gains", label: "Profil utilisateur · Gains", hint: "Ce qu'il espère (top 3)" },
          { kind: "text", key: "profil_douleurs", label: "Profil utilisateur · Douleurs", hint: "Ce qui le bloque (top 3)" },
          { kind: "text", key: "produits", label: "Carte de valeur · Produits et services", hint: "Ce que vous proposez" },
          { kind: "text", key: "createurs_gains", label: "Carte de valeur · Créateurs de gains" },
          { kind: "text", key: "reducteurs_douleurs", label: "Carte de valeur · Réducteurs de douleurs" },
        ],
      },
    ],
  },
  B: {
    title: "Annexe B · Fiche projet",
    window: "submit_medical",
    intro: "Une fiche par équipe. Résumez l'Annexe A sans la recopier. N'incluez aucune donnée patient identifiable.",
    sections: [
      {
        title: "1. L'équipe et le projet",
        fields: [
          { kind: "line", key: "solution", label: "Nom de la solution" },
          { kind: "track", key: "track", label: "Track / axes", axes: true },
          { kind: "line", key: "contact", label: "Contact principal", hint: "Nom et e-mail ou téléphone." },
          {
            kind: "table",
            key: "membres",
            label: "Membres",
            columns: [{ label: "Nom et prénom" }, { label: "Rôle" }, { label: "Compétence / contribution" }],
            rows: 7,
          },
        ],
      },
      {
        title: "2. Le problème et les utilisateurs",
        fields: [
          { kind: "text", key: "probleme", label: "Problème prioritaire", hint: "Qui, quelle difficulté, quelle situation ?" },
          { kind: "text", key: "utilisateurs", label: "Utilisateurs visés", hint: "Utilisateur principal et acteurs concernés." },
          { kind: "text", key: "realite", label: "Réalité du besoin", hint: "Sources, observations, retours métier." },
          { kind: "text", key: "evolution", label: "Évolution depuis l'idéation", hint: "Ce qui a changé et pourquoi." },
        ],
      },
      {
        title: "3. La solution",
        fields: [
          { kind: "text", key: "phrase", label: "Solution en une phrase", hint: "Pour qui, quel besoin et quel résultat ?" },
          { kind: "text", key: "valeur", label: "Proposition de valeur", hint: "Différence avec la pratique actuelle." },
          {
            kind: "table",
            key: "fonctions",
            label: "Fonctions médicales prioritaires",
            hint: "État : satisfaite, partielle, simulée ou non satisfaite.",
            columns: [{ label: "Besoin / fonction" }, { label: "Critère et preuve / test" }, { label: "État", options: FUNCTION_STATES }],
            rows: 6,
          },
        ],
      },
      {
        title: "4. Intégration de l'IA et validation médicale",
        fields: [
          { kind: "text", key: "role_ia", label: "Rôle de l'IA et données", hint: "Tâche, méthode, entrées / sorties, provenance." },
          { kind: "text", key: "explicabilite", label: "Explicabilité et traçabilité", hint: "Éléments vérifiables derrière les résultats." },
          { kind: "text", key: "validation", label: "Validation médicale", hint: "Références, retours, cas testés, résultats et corrections." },
          { kind: "text", key: "securite", label: "Sécurité et limites", hint: "Erreurs, confidentialité, revue humaine." },
        ],
      },
      {
        title: "5. Impact et faisabilité",
        fields: [
          { kind: "text", key: "impact", label: "Impact utilisateur", hint: "Avant / après, bénéfice et indicateur." },
          { kind: "text", key: "ergonomie", label: "Ergonomie et accessibilité", hint: "Langues, compréhension et interactions." },
          { kind: "text", key: "couts", label: "Coûts et contraintes", hint: "Estimation, dépendances, compromis." },
          { kind: "text", key: "echelle", label: "Passage à l'échelle", hint: "Capacité, fiabilité et maintenance." },
        ],
      },
      {
        title: "6. Avancement et livrables",
        fields: [
          { kind: "text", key: "etat", label: "État du projet", hint: "Logiciel, matériel réel ou simulé, hybride ; ce qui fonctionne." },
          { kind: "line", key: "github", label: "Dépôt GitHub", hint: "Lien accessible au jury." },
          { kind: "line", key: "pitch", label: "Pitch", hint: "Lien du support de présentation." },
          { kind: "line", key: "architecture", label: "Architecture", hint: "Lien de la documentation : architecture, flux, organisation du code." },
          { kind: "line", key: "demo", label: "Démo (4–5 min)", hint: "Lien de la vidéo." },
          { kind: "text", key: "suite", label: "Suite du projet", hint: "Validations et ressources nécessaires." },
        ],
      },
    ],
  },
};

export type AnnexData = Record<string, string | string[] | string[][]>;

const MAX = { line: 300, text: 3000, cell: 1000 };

export const rowCount = (rows: readonly string[] | number) => (typeof rows === "number" ? rows : rows.length);
export const trackOf = (value: unknown) => TRACKS.find((t) => t.value === value);

/**
 * Reads an annex form: only the fields of the annex, trimmed and capped, options checked.
 * Form names: the field key, "<key>.<row>.<col>" for a table cell, "axes" for the chosen axes.
 */
export function parseAnnex(annex: AnnexKey, form: FormData): AnnexData {
  const get = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);
  const out: AnnexData = {};
  for (const section of ANNEXES[annex].sections) {
    for (const f of section.fields) {
      if (f.kind === "line" || f.kind === "text") {
        out[f.key] = get(f.key, MAX[f.kind]);
      } else if (f.kind === "track") {
        const track = trackOf(form.get("track"));
        out.track = track?.value ?? "";
        if (f.axes) {
          const letters = AXIS_LETTERS.slice(0, track?.axes.length ?? 0) as readonly string[];
          out.axes = form.getAll("axes").map(String).filter((a, i, all) => letters.includes(a) && all.indexOf(a) === i).sort();
        }
      } else {
        out[f.key] = Array.from({ length: rowCount(f.rows) }, (_, r) =>
          f.columns.map((col, c) => {
            const v = get(`${f.key}.${r}.${c}`, MAX.cell);
            return col.options && !col.options.includes(v) ? "" : v;
          }),
        );
      }
    }
  }
  return out;
}

/** Share of the annex's boxes that hold something, from 0 to 1 (a table counts as one box). */
export function annexProgress(annex: AnnexKey, data: AnnexData | null): number {
  if (!data) return 0;
  const fields = ANNEXES[annex].sections.flatMap((s) => s.fields);
  const filled = fields.filter((f) => {
    const v = data[f.key];
    return Array.isArray(v) ? v.flat().some((s) => s !== "") : !!v;
  }).length;
  return filled / fields.length;
}
