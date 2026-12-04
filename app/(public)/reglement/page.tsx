import type { Metadata } from "next";
import Link from "next/link";
import { Prose, Section } from "@/components/prose";

export const metadata: Metadata = { title: "Règlement" };

export default function RulesPage() {
  return (
    <Prose title="Règlement de Hack'n'Heal 2026" updated="30 novembre 2026">
      <Section id="general" title="Participation">
        <ul>
          <li>Hack&apos;n&apos;Heal 2026 a lieu les samedi 5 et dimanche 6 décembre 2026 à l&apos;INSAT, Centre Urbain Nord, Tunis.</li>
          <li>La participation est ouverte aux étudiant·e·s de 18 ans ou plus.</li>
          <li>
            Frais d&apos;inscription : hackathon médical 15 DT, hackathon bioinformatique 20 DT, les deux 30 DT. Les membres de
            l&apos;INSAT Android Club ou de Symbio INSAT paient 10 DT, 15 DT et 25 DT.
          </li>
          <li>On peut participer à une compétition ou aux deux, avec une équipe différente pour chacune.</li>
          <li>Chaque participant·e confirme son adresse email ; une inscription non confirmée sous 72 heures est supprimée.</li>
          <li>Les organisateurs peuvent refuser une inscription en double, fictive ou contraire à ce règlement.</li>
        </ul>
      </Section>

      <Section id="equipes" title="Équipes">
        <ul>
          <li>Hackathon médical : 4 à 7 membres. Hackathon bioinformatique : 2 à 4 membres.</li>
          <li>
            Chaque équipe réunit au moins un profil santé (médecine, pharmacie, biologie, chimie) et un profil tech (développement,
            IA et data). Une personne en bioinformatique, ou dont les spécialités relèvent des deux côtés, compte pour l&apos;un ou
            l&apos;autre, mais pas pour les deux à elle seule.
          </li>
          <li>
            À l&apos;inscription, chaque participant·e indique s&apos;il ou elle accepte de faire partie d&apos;une équipe mixte. Les
            organisateurs en tiennent compte quand ils composent ou complètent les équipes.
          </li>
          <li>
            La date limite officielle des inscriptions et des changements d&apos;équipe du hackathon médical est le vendredi 4
            décembre à 22:00 ; après elle, les inscriptions tardives restent possibles tant que les organisateurs ne les ont pas
            fermées.
          </li>
          <li>
            Les inscriptions au hackathon bioinformatique ouvrent le mardi 1er décembre à 08:00. La date limite officielle est le
            vendredi 4 décembre à 23:59 ; après elle, les inscriptions tardives et les changements d&apos;équipe restent possibles
            jusqu&apos;à ce que les organisateurs les ferment.
          </li>
          <li>À la clôture, les organisateurs peuvent compléter, fusionner ou recomposer les équipes incomplètes et y placer les participant·e·s sans équipe.</li>
        </ul>
      </Section>

      <Section id="medical" title="Hackathon médical">
        <ul>
          <li>
            Le défi est décrit dans le{" "}
            <Link href="/defi" className="font-semibold text-emerald underline">
              cahier des charges
            </Link>
            , publié le mercredi 25 novembre : trois tracks (cancérologie ; maladies systémiques et diabète ; accès aux soins et
            coordination). Chaque équipe choisit un seul track.
          </li>
          <li>
            Chaque équipe remplit depuis l&apos;espace de ses membres l&apos;<strong>Annexe A</strong> (soumission des idées, réservée aux équipes complètes) puis
            l&apos;<strong>Annexe B</strong> (fiche projet) avec les liens de ses livrables, toutes deux avant le{" "}
            <strong>vendredi 4 décembre à 22:00</strong> : support de pitch, dépôt GitHub accessible au jury,
            documentation de l&apos;architecture et démonstration de 4 à 5 minutes. L&apos;heure du serveur fait foi.
          </li>
          <li>Une équipe sans Annexe B ne présente pas son pitch.</li>
          <li>
            Le vendredi 4 ou le samedi 5 décembre, selon l&apos;horaire communiqué par son ami d&apos;équipe, chaque équipe présente
            son pitch et sa démonstration devant le jury à l&apos;INSAT.
          </li>
          <li>
            Grille du jury, sur 100 : pertinence médicale (20 %), conception centrée utilisateur (15 %), qualité technique (15 %),
            intégration de l&apos;IA (15 %), sécurité et validation (10 %), faisabilité et scalabilité (10 %), pitch et démonstration
            (10 %), innovation et impact (5 %). En cas d&apos;égalité, la pertinence médicale départage, puis la délibération du jury.
          </li>
        </ul>
      </Section>

      <Section id="bioinfo" title="Hackathon bioinformatique">
        <ul>
          <li>La compétition se déroule sur Kaggle pendant 12 heures, le samedi 5 décembre, à l&apos;INSAT.</li>
          <li>Le lien de la compétition est dévoilé au lancement sur la page Bioinformatique. Le nom de l&apos;équipe sur Kaggle doit être celui de l&apos;équipe inscrite.</li>
          <li>La date de fin et le classement sont ceux de Kaggle (classement privé). Chaque participant·e apporte son ordinateur portable.</li>
        </ul>
      </Section>

      <Section id="donnees" title="Données et éthique">
        <ul>
          <li>Aucune donnée de patient identifiable, aucune image médicale ou cas reconnaissable ne doit être utilisée ni publiée.</li>
          <li>Les jeux de données utilisés sont cités avec leur licence.</li>
          <li>Un projet présenté comme un outil de diagnostic ou de traitement doit indiquer ses limites ; aucune promesse de guérison.</li>
        </ul>
      </Section>

      <Section id="the-wall" title="The Wall">
        <ul>
          <li>
            The Wall est l&apos;espace de publication en ligne de l&apos;événement. Il est ouvert à toute personne de 18 ans ou plus,
            inscrite ou non à un hackathon, qui confirme son adresse email. Chaque auteur·e peut y publier jusqu&apos;à 3 messages
            (projet, idée ou réflexion, 800 caractères, un lien facultatif, pas d&apos;image) jusqu&apos;au mercredi 2 décembre à 23:59.
          </li>
          <li>
            Un message peut citer jusqu&apos;à 4 co-auteur·e·s, avec leur accord. La personne qui le publie reste l&apos;interlocutrice
            des organisateurs.
          </li>
          <li>Chaque message est relu par un modérateur avant publication. Sont refusés : données de patients, affirmations médicales sans source, promesses de guérison, publicité, harcèlement.</li>
          <li>
            Tout le monde peut aimer un message, une fois par message et par navigateur, jusqu&apos;au{" "}
            <strong>jeudi 3 décembre à 20:00</strong>. Chaque message peut être signalé ; au bout de 3 signalements, il est masqué
            jusqu&apos;à sa relecture.
          </li>
          <li>
            L&apos;auteur·e du message le plus aimé obtient 3 minutes sur scène le dimanche, avant la remise des prix. Les organisateurs
            vérifient les votes : les mentions « j&apos;aime » frauduleuses (comptes multiples, scripts, achats) sont annulées et
            peuvent entraîner la disqualification.
          </li>
          <li>En cas d&apos;égalité, le message qui a atteint son total en premier l&apos;emporte. Le gagnant est annoncé le vendredi 4 décembre et confirme sa présence avant le samedi 5 décembre à 12:00, sans quoi la place revient au suivant.</li>
        </ul>
      </Section>

      <Section id="jeux" title="Mini-jeux">
        <ul>
          <li>Les mini-jeux sont ouverts à tous. Pour figurer au classement des lots, saisis ton code participant.</li>
          <li>Seul le meilleur score de chaque joueur compte ; les classements sont figés le dimanche 6 décembre à 12:00.</li>
          <li>Les trois premiers de chaque jeu reçoivent des goodies. Les jeux n&apos;ont aucun effet sur les compétitions ni sur The Wall.</li>
          <li>Les scores obtenus par triche ou par modification du jeu sont supprimés.</li>
        </ul>
      </Section>

      <Section id="conduite" title="Conduite et image">
        <ul>
          <li>Respect des autres participant·e·s, des mentors, du jury, des bénévoles et des locaux de l&apos;INSAT.</li>
          <li>L&apos;événement est photographié et filmé. Si tu ne veux pas apparaître, coche la case prévue dans ton espace : un repère sur ton badge le signale aux photographes.</li>
          <li>
            Le traitement des données personnelles est décrit dans la{" "}
            <Link href="/confidentialite" className="font-semibold text-emerald underline">
              politique de données personnelles
            </Link>
            .
          </li>
        </ul>
      </Section>
    </Prose>
  );
}
