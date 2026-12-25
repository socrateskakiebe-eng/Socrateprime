// Décor de Noël 2026 de Socrate Prime : guirlande, message de fêtes et neige légère.
// Il s'arrête tout seul après le 7 janvier 2027. Pour le retirer avant, voir noel.css.
(() => {
  if (Date.now() > Date.UTC(2027, 0, 7, 23, 0)) return;

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "noel/noel.css";
  document.head.appendChild(style);

  const header = document.querySelector("header");
  if (header) {
    const g = document.createElement("div");
    g.className = "noel-guirlande";
    g.setAttribute("aria-hidden", "true");
    header.appendChild(g);
  }

  const titre = document.querySelector(".hero h1");
  if (titre) {
    const v = document.createElement("p");
    v.className = "noel-voeux";
    v.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.6 6.3L21 9l-5 4.3L17.5 20 12 16.6 6.5 20 8 13.3 3 9l6.4-.7z"/></svg>Joyeux Noël <span>et belle année 2027 !</span>';
    titre.before(v);
  }

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas");
  c.className = "noel-neige";
  c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const ctx = c.getContext("2d");
  let w, h, flocons = [];
  const taille = () => {
    const r = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    c.width = w * r; c.height = h * r; ctx.setTransform(r, 0, 0, r, 0, 0);
    const n = Math.round(Math.min(70, w / 18));
    flocons = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.2, v: .3 + Math.random() * .8, d: Math.random() * Math.PI * 2 }));
  };
  taille();
  addEventListener("resize", taille);
  const tomber = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    for (const f of flocons) {
      f.y += f.v; f.d += .01; f.x += Math.sin(f.d) * .4;
      if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    if (!document.hidden) requestAnimationFrame(tomber);
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) requestAnimationFrame(tomber); });
  requestAnimationFrame(tomber);
})();
