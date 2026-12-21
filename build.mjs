// Générateur du site Instant Terrasse — Node pur, sans dépendance.
// `node build.mjs` produit le dossier dist/ que Vercel publie.
import { mkdirSync, writeFileSync, readFileSync, cpSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { SITE, POSE, UNIVERS, AUTRES, PAGES } from "./src/pages.mjs";
import { CONTENUS } from "./src/contenus.mjs";
import { carteProduit, VIGNETTES } from "./src/vignettes.mjs";
import { SCRIPT_GALERIE, imgPhoto, photo, RECADRAGES } from "./src/galerie.mjs";
import { cssPourPage } from "./src/purge-css.mjs";

// Typographie française : espace insécable avant : ; ! ? » et après « (texte visible seulement)
function insecables(html) {
  return html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/).map((m, i) =>
    i % 2 ? m : m.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0")).join("");
}

// Les pages rédigées remplacent leur version « en préparation ».
for (const p of PAGES) if (CONTENUS[p.chemin]) Object.assign(p, CONTENUS[p.chemin], { statut: "redigee" });
for (const c of Object.keys(CONTENUS)) if (!PAGES.some((p) => p.chemin === c)) throw new Error(`Contenu sans page dans le plan : ${c}`);

// Pages « en préparation » : absentes des menus et du pied de page tant qu'elles ne sont pas rédigées.
const PREP = new Set(PAGES.filter((p) => p.statut === "preparation").map((p) => p.chemin));
const visible = ([c]) => !PREP.has(c);

// Tant que le site est en test, il reste invisible pour les moteurs de recherche.
// À passer à true seulement le jour de la bascule du domaine instantterrasse.com.
const EN_LIGNE = true;

const DIST = "dist";
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
if (existsSync("public")) cpSync("public", DIST, { recursive: true });

const css = readFileSync("src/style.css", "utf8");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Contrôle : chaque chemin est unique et se termine par /.
const vus = new Set();
for (const p of PAGES) {
  if (!p.chemin.endsWith("/")) throw new Error(`Chemin sans / final : ${p.chemin}`);
  if (vus.has(p.chemin)) throw new Error(`Chemin en double : ${p.chemin}`);
  vus.add(p.chemin);
}

// ---------- Menu ----------
// Lien de sous-menu : vignette photo et description courte (visibles seulement dans le menu mobile).
const vignetteMenu = (chemin) => {
  if (chemin === "/nos-terrasses/" || chemin === "/pergolas-lyon/") return `<span class="mm-vig mm-vq" aria-hidden="true"><b>?</b></span>`;
  // Structures : vue éclatée de la structure aluminium (Antoine, 16/11/2026).
  if (chemin === "/structure-terrasse-lyon/") return `<span class="mm-vig mm-vig-struct" aria-hidden="true"><img src="/assets/img/bois/structure-aluminium-400.webp" alt="" width="52" height="52" loading="lazy" decoding="async"></span>`;
  const cle = VIGNETTES[chemin];
  if (!cle) return `<span class="mm-vig mm-vig-vide" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 3 20h18L12 4z"/><path d="M12 4v16"/><path d="M12 20l-3.5-6M12 20l3.5-6"/><path d="M10 3.5l2 .5 2-.5"/></svg></span>`;
  const p = photo(cle);
  return `<span class="mm-vig" aria-hidden="true"><img src="/assets/img/${p.dossier}/${p.cle}-400.webp" alt="" width="52" height="52" loading="lazy" decoding="async"></span>`;
};
const lienMenu = ([chemin, titre, desc, court, separe], actuel) =>
  `<li${separe ? ' class="mm-sep"' : ""}><a href="${chemin}"${chemin === actuel ? ' aria-current="page"' : ""}>${vignetteMenu(chemin)}<span class="mm-txt"><b>${court ?? titre}</b>${desc ? `<small>${desc}</small>` : ""}</span></a></li>`;

// Pictos des rubriques (menu mobile).
const ic = (d) => `<svg class="mm-ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONES_MENU = {
  // Terrasse : platelage en perspective ; aménagements : pergola à lames ; types de projets : maison et piscine
  terrasses: ic('<path d="M7 9h10l4 11H3z"/><path d="M5.2 14h13.6"/><path d="M10 9l-1.3 11M14 9l1.3 11"/>'),
  amenagements: ic('<path d="M3 5h18M3 8h18"/><path d="M6.5 5v3M10 5v3M14 5v3M17.5 5v3"/><path d="M5 8v12M19 8v12"/><path d="M2 20h20"/>'),
  projets: ic('<path d="M3 11l9-7 9 7"/><path d="M5.5 9.5V15h13V9.5"/><path d="M10.5 15v-3.5h3V15"/><path d="M2 19c1.7 0 1.7-1.3 3.3-1.3S7 19 8.7 19s1.7-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.3-1.3S20.3 19 22 19"/>'),
  galerie: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/>'),
  methode: ic('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.5"/><circle cx="4.5" cy="12" r="1.5"/><circle cx="4.5" cy="18" r="1.5"/>'),
  professionnels: ic('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>'),
};

const menuUnivers = (u0, actuel) => {
  const u = { ...u0, groupes: u0.groupes.map((g) => ({ ...g, pages: u0.menuToujours ? g.pages : g.pages.filter(visible) })).filter((g) => g.pages.length) };
  if (!u.groupes.length) return "";
  const pages = u.groupes.flatMap((g) => g.pages);
  const dansUnivers = pages.some(([c]) => c === actuel);
  if (pages.length === 1) {
    return `<li class="menu-item"><a class="menu-lien${dansUnivers ? " actif" : ""}" href="${pages[0][0]}">${u.nom}</a></li>`;
  }
  return `<li class="menu-item">
    <details class="menu-deroulant">
      <summary class="menu-lien${dansUnivers ? " actif" : ""}">${ICONES_MENU[u.cle] ?? ""}<span class="mm-nom">${u.nom}</span></summary>
      ${u.cascade ? `<div class="sous-menu sous-menu-cascade">
        <ul class="cascade">${u.groupes.map((g) => `<li class="cascade-item${g.pages.some(([c]) => c === actuel) ? " cascade-actif" : ""}"><button type="button" class="cascade-titre">${g.nom}</button><div class="cascade-panneau"><div><p class="sous-menu-titre">${g.nom}</p><ul class="cascade-liste">${g.pages.map((p) => lienMenu(p, actuel)).join("")}</ul></div>${g.photo ? `<a class="cascade-photo" href="${g.pages[0][0]}" tabindex="-1" aria-hidden="true">${imgPhoto(g.photo, { sizes: "220px" })}</a>` : ""}</div></li>`).join("")}</ul>
      </div>` : `<div class="sous-menu${u.groupes.length > 2 ? " sous-menu-large" : ""}${u.cle === "professionnels" ? " sous-menu-droite" : ""}">
        ${(() => {
          const groupe = (g) => `<div>${g.nom ? `<p class="sous-menu-titre">${g.nom}</p>` : ""}<ul class="${g.pages.length > 4 && u.groupes.length === 1 ? "sm-2col" : ""}${g.pages.some((p) => p[4]) ? " sm-rev" : ""}">${g.pages.map((p) => lienMenu(p, actuel)).join("")}</ul></div>`;
          // Plus de deux groupes : le premier en colonne de gauche, les autres empilés à droite (ordinateur).
          return u.groupes.length > 2 ? `<div class="sm-col">${groupe(u.groupes[0])}</div><div class="sm-col">${u.groupes.slice(1).map(groupe).join("")}</div>` : u.groupes.map(groupe).join("");
        })()}
      </div>`}
    </details>
  </li>`;
};

const entete = (actuel) => `
<header class="entete">
  <div class="conteneur entete-in">
    <a class="logo" href="/" aria-label="Instant Terrasse, accueil"><img src="/assets/img/logo-instant-terrasse-180.webp" srcset="/assets/img/logo-instant-terrasse-180.webp 1x, /assets/img/logo-instant-terrasse-360.webp 2x" alt="Instant Terrasse" width="178" height="62"></a>
    <div class="entete-contact">
      <a href="tel:${SITE.telLien}" aria-label="Appeler le ${SITE.tel}"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg></a>
      <a href="${SITE.whatsapp}" aria-label="Écrire sur WhatsApp"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zm8.4-18.2A11.8 11.8 0 0 0 12 .2C5.5.2.2 5.5.2 12c0 2.1.5 4.1 1.6 5.9L.1 24l6.3-1.7c1.7.9 3.7 1.4 5.6 1.4 6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.2-6.1-3.4-8.3z"/></svg></a>
      <a href="mailto:${SITE.email}" aria-label="Écrire à ${SITE.email}"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="m3 6 9 7 9-7"/></svg></a>
    </div>
    <details class="burger">
      <summary aria-label="Ouvrir le menu"><span></span><span></span><span></span></summary>
    </details>
    <nav class="menu" aria-label="Navigation principale">
      <ul class="menu-liste">
        ${["terrasses", "amenagements", "projets"].map((c) => menuUnivers(UNIVERS.find((u) => u.cle === c), actuel)).join("")}
        <li class="menu-item"><a class="menu-lien${actuel === "/realisations/" ? " actif" : ""}" href="/realisations/">${ICONES_MENU.galerie}<span class="mm-nom">Galerie</span></a></li>
        <li class="menu-item"><a class="menu-lien" href="/#methode">${ICONES_MENU.methode}<span class="mm-nom">Notre méthode</span></a></li>
        ${menuUnivers(UNIVERS.find((u) => u.cle === "professionnels"), actuel)}
        <li class="menu-cta"><a class="bouton" href="/contact/">Demander un devis gratuit</a><a class="menu-tel" href="tel:${SITE.telLien}">ou appelez le ${SITE.tel}</a></li>
      </ul>
    </nav>
    <a class="bouton bouton-petit entete-cta" href="/contact/">Devis gratuit</a>
  </div>
</header>`;

// ---------- Pied de page ----------
const univ = (cle) => UNIVERS.find((u) => u.cle === cle).groupes.flatMap((g) => g.pages);
const pied = (corps = "") => {
  const credits = [...new Set([...corps.matchAll(/data-credit="(©[^"]+)"/g)].map((m) => m[1]))];
  return `
<footer class="pied">
  <div class="conteneur pied-grille">
    <div>
      <p class="logo"><img src="/assets/img/logo-instant-terrasse-clair-184.webp" srcset="/assets/img/logo-instant-terrasse-clair-184.webp 1x, /assets/img/logo-instant-terrasse-clair-368.webp 2x" alt="Instant Terrasse" width="184" height="64" loading="lazy" decoding="async"></p>
      <p>Terrasses, pergolas et aménagements extérieurs sur mesure — Lyon &amp; sa région.</p>
      <p><a href="tel:${SITE.telLien}">${SITE.tel}</a><br><a href="mailto:${SITE.email}">${SITE.email}</a><br>${SITE.adresse}</p>
    </div>
    ${[
      ["Terrasses", univ("terrasses")],
      ["Types de projets", [...univ("projets"), ...univ("professionnels")]],
      ["Pergolas & extérieur", univ("amenagements")],
      ["Instant Terrasse", AUTRES],
    ].map(([nom, pages]) => `<details class="pied-groupe" open><summary class="pied-titre">${nom}</summary><ul>${pages.filter(visible).map(([c, t, , court]) => `<li><a href="${c}">${court ?? t}</a></li>`).join("")}</ul></details>`).join("")}
  </div>
  <p class="conteneur mentions">© ${new Date().getFullYear()} Instant Terrasse — une marque d'ESCOM HABITAT · <a href="/mentions-legales/">Mentions légales</a> · <a href="/confidentialite/">Confidentialité et cookies</a> · <button type="button" class="lien-cookies" data-cookies="gerer">Gérer les cookies</button>${credits.length ? ` · Crédits photo : ${credits.join(", ")}` : ""}</p>
</footer>`;
};

// ---------- Page « en préparation » ----------
const corpsPreparation = (p) => {
  const u = UNIVERS.find((x) => x.cle === p.univers);
  const voisines = u ? u.groupes.flatMap((g) => g.pages).filter(([c]) => c !== p.chemin).slice(0, 6) : [];
  return `
<section class="hero hero-page">
  <div class="conteneur">
    ${u ? `<p class="fil"><a href="/">Accueil</a> › ${u.nom}</p>` : `<p class="fil"><a href="/">Accueil</a></p>`}
    <h1>${esc(p.h1)}</h1>
    <p class="chapo">${esc(p.intro)}</p>
    <p class="actions"><a class="bouton" href="/contact/">Demander un devis gratuit</a> <a class="bouton bouton-clair" href="tel:${SITE.telLien}">${SITE.tel}</a></p>
  </div>
</section>
<section class="bloc">
  <div class="conteneur">
    <div class="encart-preparation">
      <p><strong>Page en préparation.</strong> Le contenu, les photos et les informations détaillées de cette page sont en cours de rédaction.</p>
    </div>
    ${u ? `<p class="note-pose">${POSE}</p>` : ""}
  </div>
</section>
${voisines.length ? `<section class="bloc bloc-alt"><div class="conteneur"><h2>À voir aussi</h2><div class="grille grille-3">${voisines.map(([c, t, x]) => carteProduit(c, t, x)).join("")}</div></div></section>` : ""}`;
};

// Précharge l'image prioritaire de la page (LCP) dès le <head>.
// Image de partage (réseaux sociaux) : la photo d'en-tête, en 1200 px.
const ogImage = (corps = "") => { const m = corps.match(/<img[^>]*fetchpriority="high"[^>]*>/); const ss = m?.[0].match(/srcset="([^"]+)"/)?.[1]; if (!ss) return ""; const l = ss.split(",").map((x) => x.trim().split(" ")).map(([u, w]) => [u, parseInt(w)]).filter(([, w]) => w <= 1400).sort((x, y) => y[1] - x[1]); return l[0]?.[0] ?? ""; };
const OG_DEFAUT = "/assets/img/aluminium/alu-piscine-blanche-vue-1200.webp";
const preloadLcp = (corps = "") => {
  const m = corps.match(/<img[^>]*fetchpriority="high"[^>]*>/);
  if (!m) return "";
  const srcset = m[0].match(/srcset="([^"]+)"/)?.[1], sizes = m[0].match(/sizes="([^"]+)"/)?.[1];
  // Photo d'en-tête avec version portrait mobile : un préchargement par format (media), pas de double téléchargement.
  const src = corps.match(/<source media="\(max-width:700px\)" srcset="([^"]+)" sizes="100vw">\s*<img[^>]*fetchpriority="high"/);
  if (src && srcset) return `<link rel="preload" as="image" media="(max-width:700px)" imagesrcset="${src[1]}" imagesizes="100vw" fetchpriority="high"><link rel="preload" as="image" media="(min-width:701px)" imagesrcset="${srcset}" imagesizes="${sizes ?? "100vw"}" fetchpriority="high">`;
  return srcset ? `<link rel="preload" as="image" imagesrcset="${srcset}" imagesizes="${sizes ?? "100vw"}" fetchpriority="high">` : "";
};

// Pages exclues du sitemap et non indexées : pages techniques et pages encore « en préparation »
// (contenu trop mince pour Google ; elles rejoignent le sitemap dès qu'elles sont rédigées).
const horsSitemap = (p) => p.horsPlan || p.statut === "preparation";

// Mesure d'audience Vercel (sans cookie), comme sur Horizon Fenêtre (09/12/2026) : Web Analytics + Speed Insights,
// événements « Demande de devis » (page /merci/) et « Appel téléphone » (clic sur un lien tel:). Pas sur la 404 ni sur /erreur-envoi/.
const SCRIPT_ANALYTICS = "/_vercel/insights/script.js";
const SCRIPT_SPEED = "/_vercel/speed-insights/script.js";
const MESURE = `<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};window.si=window.si||function(){(window.siq=window.siq||[]).push(arguments)};document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="tel:"]');if(a){va('event',{name:'Appel téléphone'});va('pageview',{route:'/suivi/appel-telephone/',path:'/suivi/appel-telephone/'});}});</script><script defer src="${SCRIPT_ANALYTICS}"></script><script defer src="${SCRIPT_SPEED}"></script>`;
const SUIVI_DEVIS = `<script>window.va&&va('event',{name:'Demande de devis'});</script>`;
const avecMesure = (p) => !["/404/", "/erreur-envoi/"].includes(p.chemin);

// Google Ads (21/12/2026) : mesure des demandes venues des annonces. Rien n'est chargé depuis Google avant un clic sur « Accepter »
// (CNIL : consentement préalable, refuser aussi simple qu'accepter). Choix gardé 6 mois sur l'appareil, modifiable par « Gérer les cookies ».
// Origine et page d'arrivée (21/12/2026) : notées dans sessionStorage après accord, jointes au formulaire. Clé « it-cookies-2 » : le texte du
// bandeau ayant changé, l'accord est redemandé. La fiche Google se reconnaît à son lien ?utm_source=fiche-google.
// Mesure seulement : personnalisation publicitaire refusée d'office (pas de reciblage).
const ADS = { id: "AW-18226207337", formulaire: "19DmCM6WkfMcEOm09_JD", telephone: "r0YnCNGWkfMcEOm09_JD", whatsapp: "4D9lCNSWkfMcEOm09_JD" };
const BANDEAU = `<section class="cookies" id="cookies" aria-label="Choix des cookies" hidden><p>Avec votre accord, nous mesurons d'où viennent les demandes (annonce, recherche, autre site), notamment avec un cookie Google. Pas de publicité personnalisée. <a href="/confidentialite/#cookies-choix">En savoir plus</a></p><div class="cookies-choix"><button type="button" class="cookies-btn" data-cookies="non">Refuser</button><button type="button" class="cookies-btn" data-cookies="oui">Accepter</button></div></section>`;
const scriptAds = (p) => `<script>(function(){var CLE='it-cookies-2',B=document.getElementById('cookies'),ID='${ADS.id}',charge=false;
function lire(){try{var c=JSON.parse(localStorage.getItem(CLE));return c&&Date.now()-c.t<15552e6?c.v:null}catch(e){return null}}
function ecrire(v){try{localStorage.setItem(CLE,JSON.stringify({v:v,t:Date.now()}))}catch(e){}}
function conv(l){window.gtag&&gtag('event','conversion',{send_to:ID+'/'+l,transport_type:'beacon'})}
function origine(){var s={};try{s=JSON.parse(sessionStorage.getItem('it-origine'))||{}}catch(e){}
try{var q=new URLSearchParams(location.search),u=(q.get('utm_source')||'').toLowerCase(),r=document.referrer,h=r?new URL(r).hostname:'',o='';
if(/[?&](gclid|gbraid|wbraid|gad_source|gad_campaignid)=/.test(location.search))o='Google Ads';
else if(h===location.hostname||/(^|\\.)instantterrasse\\.com$/.test(h))return s;
else if(u==='fiche-google'||/^maps\\.google\\./.test(h))o='Fiche Google / Maps';
else if(/(^|\\.)(chatgpt\\.com|openai\\.com|perplexity\\.ai|claude\\.ai|mistral\\.ai|copilot\\.microsoft\\.com|gemini\\.google\\.com)$/.test(h)||/^(chatgpt|openai|perplexity)/.test(u))o='ChatGPT / IA';
else if(/(^|\\.)(facebook|instagram|linkedin|pinterest|tiktok|youtube)\\.[a-z.]+$|^(t\\.co|x\\.com|lnkd\\.in)$/.test(h))o='Réseaux sociaux';
else if(/^(www\\.)?google\\.[a-z.]+$|^com\\.google\\.android\\.googlequicksearchbox$/.test(h))o='Google naturel';
if(s.p&&(!o||s.o==='Google Ads'))return s;
s={o:o,p:location.pathname};sessionStorage.setItem('it-origine',JSON.stringify(s))}catch(e){}return s}
function lancer(){if(charge)return;charge=true;origine();window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'denied',analytics_storage:'denied'});gtag('js',new Date());gtag('config',ID,{allow_ad_personalization_signals:false});
var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.appendChild(s);${p.chemin === "/merci/" ? `conv('${ADS.formulaire}');` : ""}}
function effacer(){document.cookie.split(';').forEach(function(c){var n=c.split('=')[0].trim();if(n.indexOf('_gcl')===0)['',';domain='+location.hostname,';domain=.'+location.hostname].forEach(function(d){document.cookie=n+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'+d})});try{Object.keys(localStorage).forEach(function(k){if(k.indexOf('_gcl')===0)localStorage.removeItem(k)});sessionStorage.removeItem('it-origine')}catch(e){}}
var choix=lire();if(choix==='oui')lancer();else if(!choix)B.hidden=false;
document.addEventListener('submit',function(e){var f=e.target;if(!charge||f.getAttribute('action')!=='/api/contact')return;var s=origine();[['origine',s.o],['arrivee',s.p]].forEach(function(c){if(!c[1]||f.querySelector('[name="'+c[0]+'"]'))return;var i=document.createElement('input');i.type='hidden';i.name=c[0];i.value=c[1];f.appendChild(i)})});
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-cookies],a[href^="tel:"],a[href^="https://wa.me/"]');if(!t)return;var v=t.getAttribute('data-cookies');
if(v==='gerer'){B.hidden=false;B.querySelector('button').focus();return}
if(v){ecrire(v);B.hidden=true;if(v==='oui')lancer();else{effacer();if(charge)location.reload()}return}
if(charge)conv(t.href.indexOf('tel:')===0?'${ADS.telephone}':'${ADS.whatsapp}')})})();</script>`;

// ---------- Gabarit ----------
const gabarit = (p) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${!EN_LIGNE ? `<meta name="robots" content="noindex, nofollow">` : horsSitemap(p) ? `<meta name="robots" content="noindex, follow">` : `<link rel="canonical" href="${SITE.url}${p.chemin}">`}
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:locale" content="fr_FR">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Instant Terrasse">
${EN_LIGNE && !horsSitemap(p) ? `<meta property="og:url" content="${SITE.url}${p.chemin}">` : ""}
${`<meta property="og:image" content="${SITE.url}${ogImage(p.corps) || OG_DEFAUT}">\n<meta name="twitter:card" content="summary_large_image">`}
<meta name="theme-color" content="#F8F3EB">
<link rel="preload" href="/assets/fonts/montserrat-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/img/favicon-48.png">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/img/icone-192.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
${p.head ?? preloadLcp(p.corps)}
${p.jsonld ? `<script type="application/ld+json">${JSON.stringify(p.jsonld)}</script>` : ""}
<style>/*CSS*/</style>
</head>
<body>
${entete(p.chemin)}
<main id="contenu">
${p.corps ?? corpsPreparation(p)}
</main>
${pied(p.corps ?? "")}

<script>
// Un seul sous-menu ouvert à la fois, fermeture au clic extérieur ou Échap.
const d=[...document.querySelectorAll('.menu-deroulant')];
d.forEach(x=>x.addEventListener('toggle',()=>{if(x.open)d.forEach(y=>y!==x&&(y.open=false))}));
document.addEventListener('click',e=>{if(!e.target.closest('.menu-deroulant'))d.forEach(y=>y.open=false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')d.forEach(y=>y.open=false)});
${SCRIPT_GALERIE}
(()=>{const e=document.querySelector('.entete'),l=e&&e.querySelector('.menu-liste'),c=e&&e.querySelector('.entete-cta');if(!l||!c)return;const f=()=>{e.classList.remove('serre','serre2');if(innerWidth<1241)return;const ko=()=>{const a=l.firstElementChild.getBoundingClientRect(),z=l.lastElementChild.previousElementSibling.getBoundingClientRect();return z.right>c.getBoundingClientRect().left-12||a.left<e.querySelector('.logo').getBoundingClientRect().right+12};if(ko()){e.classList.add('serre');if(ko())e.classList.add('serre2')}};f();addEventListener('resize',f);document.fonts&&document.fonts.ready.then(f)})();
const en=document.querySelector('.entete');if(en){let y0=scrollY;const r=()=>{const y=scrollY;en.classList.toggle('reduit',y>60);if(Math.abs(y-y0)>6){en.classList.toggle('cache',y>y0&&y>160&&!document.body.classList.contains('menu-ouvert'));y0=y}};addEventListener('scroll',r,{passive:true});r()}
if(matchMedia('(max-width:700px)').matches)document.querySelectorAll('.pt-materiaux,.projets-car,.pieces-4,.grille-avis,.grille-essences,.trad-car,.atouts-car,.nuancier-car,.modeles-gc,.lames-alu,.terrains-car,.comp-car').forEach(c=>{const n=c.children.length,d=document.createElement('div');d.className='points';d.setAttribute('aria-hidden','true');d.innerHTML='<span></span>'.repeat(n);c.after(d);const ps=d.children;const u=()=>{const w=c.firstElementChild.getBoundingClientRect().width+14;const i=Math.min(n-1,Math.round(c.scrollLeft/w));[...ps].forEach((p,j)=>p.classList.toggle('on',j===i))};c.addEventListener('scroll',u,{passive:true});u()});
if(matchMedia('(max-width:700px)').matches)document.querySelectorAll('.pied-groupe').forEach(d=>d.open=false);
const b=document.querySelector('.burger');b&&b.addEventListener('toggle',()=>document.body.classList.toggle('menu-ouvert',b.open));
</script>
${BANDEAU}${scriptAds(p)}${avecMesure(p) ? MESURE : ""}${p.chemin === "/merci/" ? SUIVI_DEVIS : ""}
</body>
</html>`;

for (const p of PAGES) {
  if (p.statut === "preparation") p.corps = corpsPreparation(p);
  if (p.h1 && p.corps && p.chemin !== "/contact/") p.corps = p.corps.replaceAll('href="/contact/"', `href="/contact/?projet=${encodeURIComponent(p.nomProjet ?? p.h1)}"`);
}
// Fil d'Ariane (16/11/2026) : la page courante termine le fil visible ; données structurées BreadcrumbList (Accueil → page).
const NOMS_FIL = Object.fromEntries([...UNIVERS.flatMap((u) => u.groupes.flatMap((g) => g.pages.map(([c, t, d, court]) => [c, u.cle === "terrasses" && !["/structure-terrasse-lyon/", "/nos-terrasses/"].includes(c) ? t : court ?? t]))), ...AUTRES.map(([c, t]) => [c, t])]);
for (const p of PAGES) {
  if (p.chemin === "/" || !p.corps) continue;
  const nom = NOMS_FIL[p.chemin] ?? (p.h1 ?? "").replace(/<[^>]+>/g, "") ?? "";
  const nomF = nom || (p.title ?? "").split(" | ")[0];
  if (!nomF || ["/merci/", "/erreur-envoi/"].includes(p.chemin)) continue;
  const courant = `<span aria-current="page">${nomF}</span>`;
  if (p.corps.includes('<p class="fil">')) p.corps = p.corps.replace(/<p class="fil">([\s\S]*?)<\/p>/, (m, x) => `<nav class="fil" aria-label="Fil d'Ariane">${x.trim().endsWith(nomF) ? x.replace(new RegExp(`${nomF.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`), courant) : `${x} › ${courant}`}</nav>`);
  const bc = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE.url}/` }, { "@type": "ListItem", position: 2, name: nomF }] };
  p.jsonld = p.jsonld ? [].concat(p.jsonld, bc) : bc;
}
for (const p of PAGES) {
  const dossier = join(DIST, p.chemin);
  mkdirSync(dossier, { recursive: true });
  const FLECHE = `<span class="fleche" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></span>`;
  const html = gabarit(p).replaceAll('<span class="fleche" aria-hidden="true">→</span>', FLECHE);
  writeFileSync(join(dossier, "index.html"), insecables(html.replace("/*CSS*/", cssPourPage(css, html))));
}

// Page 404 (servie automatiquement par Vercel), non indexée.
{
  const p404 = { chemin: "/404/", title: "Page introuvable | Instant Terrasse", description: "Cette page n'existe pas ou a été déplacée.", statut: "preparation",
    corps: `<section class="hero hero-page"><div class="conteneur conteneur-etroit"><h1>Page introuvable</h1><p class="chapo">Cette page n'existe pas ou a été déplacée. Voici les pages les plus consultées :</p><p><a class="bouton" href="/">Accueil</a> <a class="bouton bouton-blanc" href="/terrasse-bois-lyon/">Terrasse bois</a> <a class="bouton bouton-blanc" href="/pergolas-lyon/">Pergolas</a> <a class="bouton bouton-blanc" href="/contact/">Contact et devis</a></p></div></section>` };
  const h = gabarit(p404).replace('<link rel="canonical"', '<meta name="robots" content="noindex"><link rel="x"');
  writeFileSync(join(DIST, "404.html"), insecables(h.replace("/*CSS*/", cssPourPage(css, h))));
}
writeFileSync("outils/recadrages.json", JSON.stringify(Object.fromEntries(RECADRAGES), null, 1));
writeFileSync(join(DIST, "robots.txt"), EN_LIGNE
  ? `User-agent: *\nAllow: /\nSitemap: ${SITE.url}/sitemap.xml\n`
  : `User-agent: *\nDisallow: /\n`);

// Sitemap toujours généré (pour contrôle), mais annoncé dans robots.txt seulement une fois en ligne.
const urls = PAGES.filter((p) => !horsSitemap(p)).map((p) => `<url><loc>${SITE.url}${p.chemin}</loc></url>`).join("\n");
writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);

const aRediger = PAGES.filter((p) => p.statut === "preparation").length;
console.log(`OK : ${PAGES.length} pages générées (${aRediger} en préparation) — ${EN_LIGNE ? "site EN LIGNE (indexable)" : "site de TEST (non indexé)"}`);
