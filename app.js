import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.14.0/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, updateDoc, deleteDoc, query, where, onSnapshot }
  from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { postavke } from "./postavke.js";

const app = initializeApp(postavke);
const auth = getAuth(app);
const baza = getFirestore(app);
const zadaci = collection(baza, "zadaci");

const KOLONE = [
  { id: "danas", naslov: "Danas", boja: "var(--roza)" },
  { id: "sedmica", naslov: "Ove sedmice", boja: "var(--zuta)" },
  { id: "kasnije", naslov: "Kasnije", boja: "var(--plava)" }
];

const el = (id) => document.getElementById(id);
let prekini = null; // gasi praćenje baze nakon odjave

function prijaviGresku(err) {
  el("greska").textContent = "Nešto nije uspjelo: " + err.message;
}

// Pravi HTML element s tekstom (textContent štiti od ubacivanja koda)
function napravi(oznaka, tekst = "", klasa = "") {
  const e = document.createElement(oznaka);
  e.textContent = tekst;
  e.className = klasa;
  return e;
}

function redZadatka(z) {
  const red = napravi("li", "", z.gotov ? "gotov" : "");

  const kvadrat = document.createElement("input");
  kvadrat.type = "checkbox";
  kvadrat.checked = z.gotov;
  kvadrat.setAttribute("aria-label", "Završeno: " + z.tekst);
  kvadrat.onchange = () =>
    updateDoc(doc(baza, "zadaci", z.id), { gotov: kvadrat.checked }).catch(prijaviGresku);

  const brisi = napravi("button", "Obriši");
  brisi.onclick = () => deleteDoc(doc(baza, "zadaci", z.id)).catch(prijaviGresku);

  red.append(kvadrat, napravi("span", z.tekst), brisi);
  return red;
}

function prikazi(lista) {
  el("kolone").replaceChildren(...KOLONE.map((k) => {
    const kolona = napravi("div", "", "kolona");
    kolona.style.setProperty("--boja", k.boja);

    const moji = lista.filter((z) => z.kada === k.id).sort((a, b) => a.vrijeme - b.vrijeme);
    const popis = napravi("ul");
    popis.append(...moji.map(redZadatka));

    kolona.append(napravi("h2", k.naslov), popis);
    if (!moji.length) kolona.append(napravi("p", "Ovdje još nema zadataka.", "prazno"));
    return kolona;
  }));

  const gotovo = lista.filter((z) => z.gotov).length;
  el("napredak").textContent = lista.length ? `Završeno ${gotovo} od ${lista.length}` : "";
}

el("prijava").onclick = () => {
  el("greska").textContent = "";
  signInWithPopup(auth, new GoogleAuthProvider()).catch(prijaviGresku);
};
el("odjava").onclick = () => signOut(auth);

el("novi").onsubmit = (dogadjaj) => {
  dogadjaj.preventDefault();
  const tekst = el("tekst").value.trim();
  if (!tekst) return;
  addDoc(zadaci, {
    tekst,
    kada: el("kada").value,
    gotov: false,
    vrijeme: Date.now(),
    vlasnik: auth.currentUser.uid
  }).catch(prijaviGresku);
  el("tekst").value = "";
};

onAuthStateChanged(auth, (korisnik) => {
  if (prekini) prekini();
  prekini = null;
  el("greska").textContent = "";
  el("ulaz").hidden = !!korisnik;
  el("tabla").hidden = !korisnik;
  el("profil").hidden = !korisnik;
  prikazi([]);
  if (!korisnik) return;

  el("ime").textContent = korisnik.displayName;
  el("email").textContent = korisnik.email;
  el("slika").src = korisnik.photoURL || "";

  const mojiZadaci = query(zadaci, where("vlasnik", "==", korisnik.uid));
  prekini = onSnapshot(mojiZadaci,
    (snimak) => prikazi(snimak.docs.map((d) => ({ id: d.id, ...d.data() }))),
    prijaviGresku);
});
