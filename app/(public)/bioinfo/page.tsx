import type { Metadata } from "next";
import { Upcoming } from "@/components/upcoming";
import { FEES } from "@/lib/constants";
import { formatDeadline } from "@/lib/time";
import { getWindow, regStatus, SOFT_CLOSE } from "@/lib/windows";

export const metadata: Metadata = { title: "Hackathon bioinformatique" };

export default async function BioinfoPage() {
  const reg = await getWindow("reg_bioinfo");
  const registration = regStatus(reg);
  return (
    <Upcoming
      title="Hackathon bioinformatique"
      intro="Douze heures d'analyse de données biologiques sur Kaggle, en équipe de 2 à 4, le samedi 5 décembre à l'INSAT."
      opens="Lancement le samedi 5 décembre à l'INSAT"
      facts={[
        ["Inscriptions et équipes", registration],
        ["Durée", "12 heures"],
        ["Plateforme", "Kaggle"],
        ["Matériel", "ton ordinateur portable"],
        ["Frais d'inscription", `${FEES[1].price} DT · ${FEES[1].member} DT pour les membres`],
      ]}
    >
      <p>
        Le sujet et le lien de la compétition Kaggle seront dévoilés sur cette page au lancement. La fin de la compétition et
        le classement sont ceux de Kaggle.
      </p>
      <p>
        La date limite officielle des inscriptions est le {formatDeadline(SOFT_CLOSE.reg_bioinfo!)}. Après cette date, les
        inscriptions tardives restent possibles tant que les organisateurs ne les ont pas fermées.
      </p>
      <p>
        Avant le jour J : crée ton compte sur kaggle.com, vérifie-le avec ton numéro de téléphone, et donne à ton équipe Kaggle
        le même nom que ton équipe inscrite ici.
      </p>
    </Upcoming>
  );
}
