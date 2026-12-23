// Enregistre un visiteur ou une inscription dans l'espace de stockage privé du projet.
import { put } from "@vercel/blob";
import { waitUntil } from "@vercel/functions";
import { gmailActif, alerter, repondre } from "./_courriel.js";

const DOSSIERS = { visite: "visiteurs", retour: "visiteurs", formation: "inscriptions-formation" };
const propre = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
const pourFichier = v => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9+]+/g, "-").replace(/^-+|-+$/g, "");
const json = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Alerte de secours par Airtable, tant que Gmail n'est pas relié. Une panne ici ne doit jamais bloquer le visiteur : tout est déjà enregistré.
async function prevenir(infos) {
  const url = process.env.ALERTE_WEBHOOK_URL;
  if (!url) return;
  const sansMiseEnForme = v => v.replace(/[\\*`#\[\]<>|~]/g, " ");
  const corps = Object.fromEntries(Object.entries(infos).map(([k, v]) => [k, sansMiseEnForme(v)]));
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(5000) });
    if (!r.ok) console.error("Alerte e-mail refusée :", r.status);
  } catch (e) {
    console.error("Alerte e-mail impossible :", e?.name);
  }
}

export async function POST(request) {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) return json(403, { erreur: "origine" });

  const texte = await request.text();
  if (texte.length > 5000) return json(413, { erreur: "taille" });
  let d;
  try { d = JSON.parse(texte); } catch { return json(400, { erreur: "format" }); }
  if (!d || typeof d !== "object") return json(400, { erreur: "format" });
  if (d.site) return json(200, { ok: true }); // champ piège rempli par un robot

  const type = Object.hasOwn(DOSSIERS, d.type) ? d.type : "visite";
  const nom = propre(d.nom, 80), tel = propre(d.tel, 30), email = propre(d.email, 120), message = propre(d.message, 1000);
  const chiffres = tel.replace(/\D/g, "");
  if (nom.length < 2) return json(400, { erreur: "nom" });
  if (chiffres.length < 8 || chiffres.length > 15) return json(400, { erreur: "tel" });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { erreur: "email" });

  // Heure de Kinshasa (UTC+1 toute l'année)
  const h = new Date(Date.now() + 3600e3).toISOString();
  const jour = h.slice(0, 10), heure = h.slice(11, 19);
  const fichier = [jour, heure.replace(/:/g, "h").replace(/h(\d\d)$/, "m$1"), pourFichier(nom) || "nom", (tel.startsWith("+") ? "+" : "") + chiffres, type === "retour" ? "retour" : ""].filter(Boolean).join("_");
  const contenu = [`Nom : ${nom}`, `Téléphone : ${tel}`, `E-mail : ${email || "(non donné)"}`, message && `Message : ${message}`,
    `Type : ${{ visite: "première visite", retour: "visiteur revenu", formation: "inscription à la formation" }[type]}`, `Date : ${jour} à ${heure} (Kinshasa)`].filter(Boolean).join("\n");
  try {
    await put(`${DOSSIERS[type]}/${fichier}.txt`, contenu, { access: "private", contentType: "text/plain; charset=utf-8", addRandomSuffix: true });
  } catch (e) {
    console.error("Enregistrement impossible :", e?.name, e?.message);
    return json(502, { erreur: "stockage" });
  }
  if (type !== "retour") {
    const infos = { type: type === "formation" ? "Inscription à la formation" : "Nouveau visiteur", nom, tel, email, message, date: `${jour} à ${heure.slice(0, 5)}` };
    // Après la réponse : le visiteur n'attend pas l'envoi des e-mails.
    const taches = gmailActif() ? [alerter(infos), ...(email ? [repondre({ nom, email })] : [])] : [prevenir({ ...infos, email: email || "non donné", message: message || "aucun" })];
    waitUntil(Promise.allSettled(taches).then(r => r.forEach(x => x.status === "rejected" && console.error("E-mail non envoyé :", x.reason?.code, x.reason?.message))));
  }
  return json(200, { ok: true });
}
