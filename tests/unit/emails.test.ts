import { describe, expect, it } from "vitest";
import { feeDue } from "../../lib/constants";
import { paymentEmail, TEMPLATE_LABEL, teamPlacedEmail, wallChangesEmail, wallConfirmEmail, wallPublishedEmail, wallWinnerEmail } from "../../lib/emails";

describe("teamPlacedEmail", () => {
  it("names the team, its code and the competition, and links to the team page", () => {
    const mail = teamPlacedEmail("Amira", "Alpha", "medical", "MED-7K3Q", false, "un profil tech");
    expect(mail.subject).toBe("Tu fais partie de l'équipe Alpha");
    expect(mail.text).toContain("placé·e dans l'équipe Alpha pour le hackathon médical");
    expect(mail.text).toContain("Alpha · code MED-7K3Q");
    expect(mail.text).toContain("Ton rôle : Membre");
    expect(mail.text).toContain("Il manque encore un profil tech.");
    expect(mail.text).toMatch(/Voir mon équipe : https?:\/\/\S+\/moi\/equipe\/medical/);
    expect(mail.html).toContain("/moi/equipe/medical");
  });

  it("tells the lead, and says when the team is complete", () => {
    const mail = teamPlacedEmail("Mehdi", "Kappa", "bioinfo", "BIO-4R9T", true, "");
    expect(mail.text).toContain("Ton rôle : Chef d'équipe");
    expect(mail.text).toContain("L'équipe est complète et équilibrée.");
    expect(mail.text).toContain("/moi/equipe/bioinfo");
  });

  it("escapes names in the HTML body", () => {
    const mail = teamPlacedEmail("<b>A</b>", "R&D", "medical", "MED-7K3Q", false, "");
    expect(mail.html).not.toContain("<b>A</b>");
    expect(mail.html).toContain("R&amp;D");
  });

  it("has a label for the outbox", () => {
    expect(TEMPLATE_LABEL.team_placed).toBeTruthy();
    expect(TEMPLATE_LABEL.team_updated).toBeTruthy();
  });

  it("tells someone already in the team what it looks like now: members and team friend", () => {
    const mail = teamPlacedEmail("Amira", "Alpha", "medical", "MED-7K3Q", true, "", {
      updated: true,
      members: ["Amira Ben Ali", "Karim Trabelsi"],
      friend: { name: "Yasmine <org>", contact: "20 123 456" },
    });
    expect(mail.subject).toBe("Du nouveau pour ton équipe Alpha");
    expect(mail.text).toContain("ont mis à jour ton équipe Alpha pour le hackathon médical");
    expect(mail.text).not.toContain("placé·e");
    expect(mail.text).toContain("Membres : Amira Ben Ali, Karim Trabelsi");
    expect(mail.text).toContain("Ami d'équipe : Yasmine <org> · 20 123 456");
    expect(mail.html).toContain("Yasmine &lt;org&gt;");
    expect(mail.text).toContain("Ton rôle : Chef d'équipe");
  });

  it("leaves the team friend out when the team has none, and shows one without a contact", () => {
    expect(teamPlacedEmail("Amira", "Alpha", "medical", "MED-7K3Q", false, "", { members: ["Amira Ben Ali"] }).text).not.toContain("Ami d'équipe");
    const mail = teamPlacedEmail("Amira", "Alpha", "medical", "MED-7K3Q", false, "", { friend: { name: "Yasmine", contact: null } });
    expect(mail.text).toContain("Ami d'équipe : Yasmine\n");
  });
});

describe("The Wall emails", () => {
  it("links the author to the published post and says until when people can vote", () => {
    const mail = wallPublishedEmail("Amira", "6a1301b9-831f-424c-a05a-e9763c179ea3", "jeudi 3 décembre à 20:00");
    expect(mail.subject).toBe("Ton message est en ligne sur The Wall");
    expect(mail.text).toContain("/the-wall/6a1301b9-831f-424c-a05a-e9763c179ea3");
    expect(mail.text).toContain("jusqu'au jeudi 3 décembre à 20:00");
  });

  it("gives the request of the moderator and the page where the post is corrected", () => {
    const mail = wallChangesEmail("Amira", "Cite ta source <b>svp</b>");
    expect(mail.text).toContain("« Cite ta source <b>svp</b> »");
    expect(mail.html).toContain("Cite ta source &lt;b&gt;svp&lt;/b&gt;");
    expect(mail.text).toContain("/the-wall/publier");
  });

  it("tells the winner what they won and how to confirm", () => {
    const mail = wallWinnerEmail("Bilel", "6a1301b9-831f-424c-a05a-e9763c179ea3");
    expect(mail.text).toContain("3 minutes sur scène le dimanche 6 décembre");
    expect(mail.text).toContain("avant le samedi 5 décembre à 12:00");
  });

  it("asks an author who takes part in no hackathon to confirm, without mentioning a registration or a QR code", () => {
    const mail = wallConfirmEmail("Nour", "tok_0123456789");
    expect(mail.subject).toBe("Confirme ton adresse pour publier sur The Wall");
    expect(mail.text).toMatch(/Confirmer et publier : https?:\/\/\S+\/acces\/tok_0123456789/);
    expect(mail.text).not.toMatch(/QR|inscrit/i);
  });

  it("has outbox labels", () => {
    for (const key of ["wall_published", "wall_changes", "wall_winner"]) expect(TEMPLATE_LABEL[key], key).toBeTruthy();
  });
});

describe("payment reminder", () => {
  it("charges what is left: one competition, both, or both with one already paid", () => {
    expect(feeDue(["medical"], ["medical"])).toEqual({ price: 15, member: 10 });
    expect(feeDue(["bioinfo"], ["bioinfo"])).toEqual({ price: 20, member: 15 });
    expect(feeDue(["medical", "bioinfo"], ["medical", "bioinfo"])).toEqual({ price: 30, member: 25 });
    expect(feeDue(["medical", "bioinfo"], ["bioinfo"])).toEqual({ price: 15, member: 15 });
    expect(feeDue(["medical", "bioinfo"], ["medical"])).toEqual({ price: 10, member: 10 });
  });

  it("gives the amount, the D17 number and the place to pay in cash", () => {
    const mail = paymentEmail("Amira", ["medical"], { price: 15, member: 10 }, "11223344");
    expect(mail.text).toContain("ton inscription au hackathon médical.");
    expect(mail.text).toContain("Montant : 15 DT");
    expect(mail.text).toContain("Tarif club : 10 DT pour les membres de l'INSAT Android Club ou de Symbio INSAT");
    expect(mail.text).toContain("Par D17 : 11223344");
    expect(mail.text).toContain("En espèces : au local de l'INSAT Android Club, au 2e étage de l'INSAT");
    expect(TEMPLATE_LABEL.payment).toBeTruthy();
  });
});
