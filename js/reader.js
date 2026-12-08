// Lecteur URLHub (huburl.github.io/-) : ouvre les liens courts et affiche les pages de liens.
//
// Adresses gérées (toutes par cette même page, servie comme index.html et 404.html) :
//   /-/CODE              lien court (?q=1 : scan de QR code ; ?preview : test sans compter)
//   /-/@nom              page de liens complète
//   /-/@nom?embed=1      page de liens intégrable (<iframe>) ; options target=top, bg=0
//   /-/?id=…             page de liens par identifiant technique
//   /-/?c=CODE, ?p=nom   variantes en paramètres (compatibilité)
//
// Firestore « lite » : plus léger que le SDK complet, pour rediriger le plus vite possible.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, doc, getDoc, collection, writeBatch, increment, serverTimestamp, Timestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-lite.js";
import { firebaseConfig, appSettings } from "./firebase-config.js";
import { secretIdFor, deviceType, hostOf, isSafeUrl, SLUG_PATTERN, CODE_PATTERN, copyText, bioUrl } from "./utils.js";
import { renderBioHtml, DEFAULT_THEME } from "./bio-render.js";
import {
  normalizeCollect, collectEnabled, storedChoice, rememberChoice, gatherDetails, COLLECT_LABELS, COLLECT_KEYS,
} from "./collect.js";

const $ = (id) => document.getElementById(id);
const VIEWS = ["view-loading", "view-password", "view-interstitial", "view-consent", "view-home", "view-error", "view-bio"];
function show(id) {
  VIEWS.forEach((v) => { $(v).hidden = v !== id; });
}
function fail(title, text) {
  $("error-title").textContent = title;
  $("error-text").textContent = text;
  document.title = title;
  show("view-error");
  reportHeight();
}

// ------------------------------------------------------------------ analyse de l'adresse
const BASE = (window.READER_BASE || "/").replace(/\/?$/, "/");
const params = new URLSearchParams(location.search);
let rest = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : location.pathname.replace(/^\/+/, "");
rest = decodeURIComponent(rest).replace(/\/+$/, "");
if (/^(index|404)\.html$/i.test(rest)) rest = "";

const embed = params.get("embed") === "1";
const target = params.get("target") === "top" ? "top" : "blank";
const transparent = embed && params.get("bg") === "0";
const source = params.has("q") ? "qr" : "link";
const preview = params.has("preview"); // test depuis le gestionnaire : non compté

if (embed) {
  document.documentElement.classList.add("is-embed");
  if (transparent) document.documentElement.classList.add("is-clear");
}

let route;
if (rest.startsWith("@")) route = { kind: "bio", slug: rest.slice(1).toLowerCase() };
else if (params.get("p")) route = { kind: "bio", slug: params.get("p").toLowerCase() };
else if (params.get("id")) route = { kind: "bio", id: params.get("id") };
else if (rest || params.get("c")) route = { kind: "link", code: (params.get("c") || rest).trim() };
else route = { kind: "home" };

// ------------------------------------------------------------------ hauteur auto dans une iframe
function reportHeight() {
  if (!embed || window.parent === window) return;
  // Hauteur de la vue affichée (et non du document, qui ne descend jamais sous celle de l'iframe)
  const view = VIEWS.map((v) => $(v)).find((el) => el && !el.hidden);
  const h = Math.ceil(view ? view.getBoundingClientRect().height : document.body.scrollHeight);
  window.parent.postMessage({ type: "urlhub:bio-height", page: route.slug || route.id || "", height: h }, "*");
}
if (embed) {
  const ro = new ResizeObserver(reportHeight);
  VIEWS.forEach((v) => ro.observe($(v)));
  addEventListener("load", reportHeight);
}

// ------------------------------------------------------------------ démarrage
let db = null;
if (route.kind === "home") {
  $("home-manage").href = appSettings.managerUrl || "../manage/";
  show("view-home");
} else if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  fail("Configuration manquante", "Renseignez js/firebase-config.js.");
} else {
  db = getFirestore(initializeApp(firebaseConfig));
  if (route.kind === "bio") openBio(route);
  else openLink(route.code);
}

// ================================================================== pages de liens
function setMeta(name, content, attr = "name") {
  let m = document.querySelector(`meta[${attr}="${name}"]`);
  if (!m) {
    m = document.createElement("meta");
    m.setAttribute(attr, name);
    document.head.appendChild(m);
  }
  m.setAttribute("content", content);
}

async function openBio({ slug, id }) {
  if (!id && !SLUG_PATTERN.test(slug || "")) {
    fail("Page introuvable", "Cette page de liens n’existe pas. Vérifiez l’adresse saisie.");
    return;
  }
  try {
    if (!id) {
      const s = await getDoc(doc(db, "bioSlugs", slug));
      if (!s.exists()) {
        fail("Page introuvable", "Cette page de liens n’existe pas. Vérifiez l’adresse saisie.");
        return;
      }
      id = s.data().bioId;
    }
    if (!/^[A-Za-z0-9]{10,40}$/.test(id || "")) {
      fail("Page introuvable", "Cette page de liens n’existe pas.");
      return;
    }
    const snap = await getDoc(doc(db, "bios", id));
    if (!snap.exists()) {
      fail("Page introuvable", "Cette page de liens n’existe pas.");
      return;
    }
    renderBio({ id, ...snap.data() });
  } catch (err) {
    if (err.code === "permission-denied") fail("Page indisponible", "Cette page de liens n’est pas publiée.");
    else fail("Connexion impossible", "Le service ne répond pas. Réessayez dans un instant.");
  }
}

function renderBio(bio) {
  const pageUrl = bioUrl(bio);
  const theme = { ...DEFAULT_THEME, ...(bio.theme || {}) };
  document.title = bio.title || "Liens";
  setMeta("description", bio.description || `Les liens de ${bio.title || "cette page"}.`);
  setMeta("og:title", bio.title || "Liens", "property");
  setMeta("og:description", bio.description || "", "property");
  setMeta("og:url", pageUrl, "property");
  setMeta("robots", "index, follow");
  setMeta("theme-color", theme.bg);
  if (!transparent) {
    document.documentElement.style.background = theme.bg;
    document.body.style.background = theme.bg;
  }
  const canon = document.createElement("link");
  canon.rel = "canonical";
  canon.href = pageUrl;
  document.head.appendChild(canon);

  const root = $("view-bio");
  root.innerHTML = renderBioHtml(bio, { embed, target, transparent, pageUrl });
  root.querySelector("[data-bio-share]")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    if (navigator.share) {
      try { await navigator.share({ title: bio.title || "Liens", url: pageUrl }); return; } catch { /* annulé */ }
    }
    if (await copyText(pageUrl)) {
      btn.textContent = "Adresse copiée";
      setTimeout(() => { btn.textContent = "Partager cette page"; }, 2200);
    }
  });
  show("view-bio");
  reportHeight();
}

// ================================================================== liens courts
async function openLink(code) {
  if (!CODE_PATTERN.test(code)) {
    fail("Lien introuvable", "Ce lien court n’existe pas. Vérifiez l’adresse saisie.");
    return;
  }
  let link;
  try {
    const snap = await getDoc(doc(db, "links", code));
    if (!snap.exists()) {
      fail("Lien introuvable", "Ce lien court n’existe pas. Vérifiez l’adresse saisie.");
      return;
    }
    link = snap.data();
  } catch (err) {
    if (err.code === "permission-denied") {
      fail("Lien indisponible", "Ce lien a été désactivé, a expiré ou a atteint sa limite d’utilisations.");
    } else {
      fail("Connexion impossible", "Le service ne répond pas. Réessayez dans un instant.");
    }
    return;
  }

  const collect = normalizeCollect(link.collect);
  const wantsDetails = collectEnabled(collect) && !preview;

  const proceed = (t) => {
    if (link.interstitial) showInterstitial(t);
    else askConsent(t);
  };

  // Consentement : demandé seulement si le propriétaire a activé une collecte détaillée
  function askConsent(t) {
    if (!wantsDetails) return go(t, null);
    const saved = storedChoice(collect);
    if (saved) return go(t, saved);
    const list = $("consent-list");
    list.innerHTML = "";
    for (const k of COLLECT_KEYS) {
      if (!collect[k]) continue;
      const li = document.createElement("li");
      li.textContent = COLLECT_LABELS[k];
      list.appendChild(li);
    }
    $("consent-retention").textContent = Math.round((appSettings.statsRetentionDays || 395) / 30.4) + " mois";
    const decide = (value) => {
      if ($("consent-remember").checked) rememberChoice(value, collect);
      go(t, value);
    };
    $("consent-accept").onclick = () => decide("granted");
    $("consent-refuse").onclick = () => decide("denied");
    show("view-consent");
    $("consent-refuse").focus();
  }

  async function go(t, consent) {
    if (!t.bioId && (!t.destination || !isSafeUrl(t.destination))) {
      fail("Destination invalide", "Ce lien ne mène à aucune adresse valide.");
      return;
    }
    show("view-loading");
    if (!preview) {
      const details = consent === "granted" ? await gatherDetails(collect).catch(() => ({})) : {};
      await recordHit(link, code, consent, details).catch(() => {});
    }
    // Page de liens : affichée directement ici, sans nouvelle redirection
    if (t.bioId) openBio({ id: t.bioId });
    else location.replace(withFragment(t.destination));
  }

  function showInterstitial(t) {
    const host = t.bioId ? "Page de liens" : hostOf(t.destination);
    $("inter-host").textContent = host;
    $("inter-url").textContent = t.bioId ? "" : t.destination;
    $("inter-text").textContent = link.interstitialText || "";
    $("inter-text").hidden = !link.interstitialText;
    $("inter-continue").textContent = t.bioId ? "Ouvrir la page" : `Continuer vers ${host}`;
    $("inter-continue").onclick = () => askConsent(t);
    $("inter-cancel").onclick = () => (history.length > 1 ? history.back() : window.close());
    show("view-interstitial");
    $("inter-continue").focus();
  }

  if (link.protected) {
    let failures = 0;
    show("view-password");
    const input = $("pwd-input");
    input.focus();
    $("pwd-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("pwd-submit");
      const msg = $("pwd-error");
      if (!input.value) return;
      btn.disabled = true;
      msg.textContent = "";
      try {
        const id = await secretIdFor(code, input.value);
        const snap = await getDoc(doc(db, "links", code, "secrets", id));
        if (snap.exists()) {
          proceed({ destination: snap.data().destination || null, bioId: snap.data().bioId || null });
          return;
        }
        failures++;
        msg.textContent = "Mot de passe incorrect.";
        input.select();
        // Ralentit les essais répétés
        await new Promise((r) => setTimeout(r, failures > 4 ? 5000 : 800));
      } catch {
        msg.textContent = "Vérification impossible, réessayez.";
      } finally {
        btn.disabled = false;
      }
    });
    return;
  }

  proceed({ destination: link.destination || null, bioId: link.bioId || null });
}

/**
 * Recopie le fragment du lien court (« #… ») sur la destination, comme le ferait une redirection
 * HTTP. Indispensable pour huburl/one : la clé de déchiffrement d'un secret voyage uniquement dans
 * ce fragment (-/CODE#k=CLÉ), jamais dans Firestore ni vers le serveur.
 */
function withFragment(destination) {
  const hash = location.hash;
  if (!hash || hash === "#" || String(destination).includes("#")) return destination;
  return destination + hash;
}

/**
 * Enregistre le clic (ou scan) : compteur + ligne d'historique.
 * Sans consentement : aucune donnée personnelle. Avec : seulement les options activées sur le lien.
 */
function recordHit(link, code, consent, details) {
  const ref = document.referrer ? hostOf(document.referrer) : "";
  const referrer = ref && ref !== location.hostname ? ref.slice(0, 100) : null;
  const batch = writeBatch(db);
  batch.update(doc(db, "links", code), {
    [source === "qr" ? "scanCount" : "clickCount"]: increment(1),
    lastClickAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, "links", code, "clicks")), {
    at: serverTimestamp(),
    device: deviceType(),
    source,
    referrer,
    ownerId: link.ownerId,
    code,
    // Date d'effacement automatique (politique TTL Firestore, voir README)
    purgeAt: Timestamp.fromDate(new Date(Date.now() + (appSettings.statsRetentionDays || 395) * 86400000)),
    ...(consent ? { consent } : {}),
    ...(consent === "granted" ? details : {}),
  });
  // On n'attend jamais plus de 2 s : la redirection passe avant la statistique
  return Promise.race([batch.commit(), new Promise((r) => setTimeout(r, 2000))]);
}
