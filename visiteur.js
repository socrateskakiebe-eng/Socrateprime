// Formulaires « nom + téléphone » : accueil du site et page d'inscription.
(() => {
  const CLE = "socrateprime-visiteur";
  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)); } catch { return null; } };
  const garder = v => { try { localStorage.setItem(CLE, JSON.stringify(v)); } catch {} };
  const envoyer = d => fetch("/api/visite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d), keepalive: true, signal: AbortSignal.timeout(12000) });
  const ERREURS = { nom: "Écrivez votre nom.", tel: "Écrivez un numéro valide, par exemple 0812345678.", email: "Cet e-mail n'est pas valide. Corrigez-le ou laissez la case vide." };

  function brancher(form, type, fini) {
    const err = form.querySelector(".erreur"), btn = form.querySelector("button");
    const connu = lire();
    if (connu) for (const k of ["nom", "tel", "email"]) if (form.elements[k] && connu[k]) form.elements[k].value = connu[k];
    const refuser = (champ, texte) => { err.textContent = texte; if (champ) { form.elements[champ].setAttribute("aria-invalid", "true"); form.elements[champ].focus(); } };
    form.addEventListener("submit", async e => {
      e.preventDefault();
      err.textContent = "";
      form.querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid"));
      const d = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
      const n = d.tel.replace(/\D/g, "").length;
      if (d.nom.length < 2) return refuser("nom", ERREURS.nom);
      if (n < 8 || n > 15) return refuser("tel", ERREURS.tel);
      if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return refuser("email", ERREURS.email);
      btn.disabled = true;
      const avant = btn.textContent; btn.textContent = "Un instant…";
      let ok = false, code = "";
      try { const r = await envoyer({ ...d, type }); ok = r.ok; if (!ok) code = (await r.json()).erreur; } catch {}
      btn.disabled = false; btn.textContent = avant;
      if (ERREURS[code]) return refuser(code, ERREURS[code]);
      fini(ok, { nom: d.nom, tel: d.tel, email: d.email }, refuser);
    });
  }

  const inscription = document.getElementById("form-inscription");
  if (inscription) brancher(inscription, "formation", (ok, v, refuser) => {
    if (!ok) return refuser(null, "L'envoi n'a pas marché. Vérifiez votre connexion et réessayez.");
    garder(v);
    try { sessionStorage.setItem(CLE, "1"); } catch {}
    inscription.hidden = true;
    const m = document.getElementById("merci"); m.hidden = false; m.focus();
  });

  const accueil = document.getElementById("bienvenue");
  if (accueil) {
    let vu = false; try { vu = !!sessionStorage.getItem(CLE); } catch {}
    const connu = lire();
    const marquer = () => { try { sessionStorage.setItem(CLE, "1"); } catch {} };
    if (connu?.nom && connu?.tel) {
      if (!vu) { marquer(); envoyer({ ...connu, type: "retour" }).catch(() => {}); }
    } else if (!vu) {
      accueil.addEventListener("cancel", e => e.preventDefault());
      accueil.addEventListener("keydown", e => { if (e.key === "Escape") e.preventDefault(); });
      document.documentElement.style.overflow = "hidden";
      accueil.showModal();
      // Si l'enregistrement tombe en panne, le visiteur entre quand même ; on redemandera à la prochaine visite.
      brancher(accueil.querySelector("form"), "visite", (ok, v) => { if (ok) garder(v); marquer(); accueil.close(); document.documentElement.style.overflow = ""; });
    }
  }
})();
