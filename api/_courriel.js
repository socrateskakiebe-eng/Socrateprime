// E-mails envoyés depuis le Gmail de Socrate : alerte pour lui, réponse automatique pour le visiteur.
// Inactif tant que GMAIL_ADRESSE et GMAILCODE (mot de passe d'application Google) ne sont pas réglés dans Vercel.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { put, del, list } from "@vercel/blob";

const MAX_PAR_JOUR = 80; // protège le compte Gmail si un robot remplit le formulaire
const MOI = "Socrate Kakiebe";

const code = () => (process.env.GMAILCODE || process.env.GMAIL_MOT_DE_PASSE_APPLICATION || "").replace(/\s/g, "");
export const gmailActif = () => Boolean(process.env.GMAIL_ADRESSE && code());

const transport = () => nodemailer.createTransport({
  host: "smtp.gmail.com", port: 465, secure: true, connectionTimeout: 10000, socketTimeout: 20000,
  auth: { user: process.env.GMAIL_ADRESSE.trim(), pass: code() }
});

export async function alerter(i) {
  const moi = process.env.GMAIL_ADRESSE.trim();
  await transport().sendMail({
    from: { name: "Site Socrate Prime", address: moi }, to: moi,
    ...(i.email && { replyTo: i.email }),
    subject: `${i.type} : ${i.nom}`,
    text: `Nom : ${i.nom}\nTéléphone : ${i.tel}\nE-mail : ${i.email || "non donné"}\nMessage : ${i.message || "aucun"}\nDate : ${i.date} (heure de Kinshasa)`
  });
}

export function messageVisiteur({ nom, email }) {
  // Le nom n'est repris que s'il ressemble à un nom : pas de lien ni de publicité dans un e-mail signé Socrate.
  const salut = /^[\p{L}\p{M}][\p{L}\p{M} '’-]{1,39}$/u.test(nom) ? `Bonjour ${nom},` : "Bonjour,";
  return {
    from: { name: MOI, address: process.env.GMAIL_ADRESSE.trim() }, to: { name: "", address: email },
    subject: "Merci pour votre visite : formation BIM + IA, début le mardi 12 janvier 2027",
    headers: { "Auto-Submitted": "auto-generated" },
    text: `${salut}

Merci d'avoir visité mon site, Socrate Prime, et d'y avoir laissé votre nom. Votre intérêt me fait vraiment plaisir.

Je vous annonce ma formation « BIM + Intelligence Artificielle », qui commence le mardi 12 janvier 2027 à 14 h 30 (heure de Kinshasa), en présentiel à Kinshasa et en ligne. Le BIM est une méthode de travail autour d'une maquette 3D qui contient toutes les informations du bâtiment. Elle s'adresse aux architectes et aux ingénieurs de niveau intermédiaire et avancé. Vous trouverez l'affiche en pièce jointe.

Chaque séance dure 3 h. Vous choisissez votre logiciel, ArchiCAD ou Revit, et votre formule :
• Avec intelligence artificielle (Claude Code) : 50 $ US par logiciel, 10 séances, soit 30 h
• Sans intelligence artificielle : 30 $ US par logiciel, 10 séances, soit 30 h, avec les outils intégrés du logiciel

Si vous maîtrisez déjà les logiciels et souhaitez seulement y intégrer l'intelligence artificielle, la formation revient à 25 $ US par intégration.

Pour réserver votre place, répondez à cet e-mail en indiquant votre logiciel, votre formule et votre numéro WhatsApp.

Bien à vous,
Quartier numérique
https://socrateprime.vercel.app

Vous recevez cet e-mail parce que cette adresse a été laissée sur mon site. Si ce n'était pas vous, ignorez-le : vous n'en recevrez pas d'autre automatiquement.`
  };
}

// Un seul e-mail automatique par adresse, et un plafond par jour.
export async function repondre(visiteur) {
  const { blobs } = await list({ prefix: "deja-ecrit/", limit: 1000 });
  const hier = Date.now() - 86400e3;
  if (blobs.filter(b => new Date(b.uploadedAt) > hier).length >= MAX_PAR_JOUR) return console.warn("Plafond d'e-mails du jour atteint");
  const marque = `deja-ecrit/${createHash("sha256").update(visiteur.email.toLowerCase()).digest("hex").slice(0, 32)}.txt`;
  if (blobs.some(b => b.pathname === marque)) return;
  await put(marque, "1", { access: "private", addRandomSuffix: false, allowOverwrite: false }); // échoue si déjà écrit
  try {
    const affiche = await readFile(join(process.cwd(), "fichiers/affiche-formation-bim-ia.jpg"));
    await transport().sendMail({ ...messageVisiteur(visiteur), attachments: [{ filename: "Affiche Formation BIM IA.jpg", content: affiche }] });
  } catch (e) {
    await del(marque).catch(() => {});
    throw e;
  }
}
