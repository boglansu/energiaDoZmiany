// ---------- Etapy analizy (waga = jaka część całego czasu) ----------
const STAGES = [
  { w: 4,  name: "Inicjalizacja środowiska obliczeniowego" },
  { w: 7,  name: "Weryfikacja punktu poboru energii (PPE)" },
  { w: 10, name: "Pobieranie danych pomiarowych z licznika" },
  { w: 9,  name: "Synchronizacja danych meteorologicznych" },
  { w: 11, name: "Kompilowanie modelu nasłonecznienia" },
  { w: 12, name: "Symulacja produkcji instalacji PV" },
  { w: 10, name: "Analiza profilu zużycia i autokonsumpcji" },
  { w: 12, name: "Modelowanie cykli ładowania magazynu (BESS)" },
  { w: 9,  name: "Bilansowanie net-billing i wartości energii" },
  { w: 9,  name: "Walidacja i sprawdzanie wyników" },
  { w: 7,  name: "Generowanie raportu końcowego" },
];

// Komunikaty konsoli dla każdego etapu. {x} = wartości z formularza.
const LOGS = [
  [
    "Uruchamianie silnika analitycznego PV Audit Core v4.2.1",
    "Ładowanie modułów: irradiance, inverter-model, bess-sim, tariff-engine",
    "Alokacja buforów obliczeniowych: 8760 h × 15 min",
    "Inicjalizacja solvera numerycznego (metoda Newtona-Raphsona)",
    "Wczytywanie biblioteki charakterystyk modułów fotowoltaicznych",
    "Środowisko gotowe. Kontrola integralności: OK",
  ],
  [
    "Walidacja formatu numeru PPE {ppe}",
    "Weryfikacja sumy kontrolnej identyfikatora PPE",
    "Ustalanie Operatora Systemu Dystrybucyjnego dla lokalizacji",
    "Geokodowanie adresu: {address}",
    "Wyznaczanie współrzędnych i strefy klimatycznej",
    "Odczyt grupy taryfowej i mocy przyłączeniowej",
    "Punkt poboru zweryfikowany",
  ],
  [
    "Nawiązywanie połączenia z centralnym systemem informacji rynku energii",
    "Zgrywanie danych godzinowych: energia pobrana (A+)",
    "Zgrywanie danych godzinowych: energia oddana (A−)",
    "Pobieranie paczki danych {n}/{m}",
    "Dekompresja i deduplikacja rekordów pomiarowych",
    "Uzupełnianie luk w szeregu czasowym (interpolacja liniowa)",
    "Wykryto {k} niekompletnych interwałów – korekta zastosowana",
  ],
  [
    "Pobieranie danych typowego roku meteorologicznego (TMY)",
    "Import natężenia promieniowania GHI / DNI / DHI",
    "Kalibracja względem lokalnej stacji pomiarowej",
    "Uwzględnianie zachmurzenia i albedo podłoża",
    "Korelacja temperatury modułów z temperaturą otoczenia",
    "Synchronizacja szeregu meteo z danymi licznika: OK",
  ],
  [
    "Kompilowanie modelu geometrii słońca (azymut, elewacja)",
    "Transpozycja promieniowania na płaszczyznę modułów (model Pereza)",
    "Wyznaczanie strat od zacienienia horyzontu",
    "Kompilowanie macierzy nasłonecznienia: blok {n}/{m}",
    "Optymalizacja modelu – redukcja błędu RMSE",
    "Model nasłonecznienia skompilowany",
  ],
  [
    "Symulacja produkcji dla generatora {kwp} kWp",
    "Modelowanie sprawności falownika {installed} kW (krzywa CEC)",
    "Uwzględnianie degradacji modułów i strat termicznych",
    "Wyznaczanie strat DC/AC i obcinania mocy (clipping)",
    "Iteracja symulacji godzinowej {n}/{m}",
    "Szacowana roczna produkcja: {prod} kWh",
    "Współczynnik wydajności PR: {pr}",
  ],
  [
    "Nakładanie profilu zużycia na profil produkcji",
    "Wyznaczanie autokonsumpcji bezpośredniej",
    "Analiza szczytów poboru wieczornego i nocnego",
    "Klasyfikacja dni: robocze / weekendowe / świąteczne",
    "Bilans miesięczny: przetwarzanie miesiąca {month}",
    "Wskaźnik autokonsumpcji bez magazynu: {auto}%",
  ],
  [
    "Inicjalizacja modelu magazynu: {cap} kWh / {spow} kW",
    "Symulacja cykli ładowania i rozładowania (SoC 10–95%)",
    "Uwzględnianie sprawności round-trip i strat konwersji",
    "Analiza głębokości rozładowania (DoD)",
    "Symulacja dnia {day}/365",
    "Wyznaczanie energii niezmagazynowanej oddanej do sieci",
    "Średnie dzienne wykorzystanie pojemności: {use}%",
  ],
  [
    "Ładowanie cen rynkowych energii (RCEm)",
    "Rozliczanie depozytu prosumenckiego",
    "Wycena energii oddanej vs pobranej",
    "Analiza opłacalności wariantów rozbudowy",
    "Obliczanie prostego okresu zwrotu",
    "Bilans finansowy zakończony",
  ],
  [
    "Sprawdzanie spójności wyników cząstkowych",
    "Walidacja krzyżowa modelu (k-fold, k=10)",
    "Analiza wrażliwości: ±10% nasłonecznienie",
    "Analiza wrażliwości: ±15% zużycie",
    "Testowanie scenariuszy granicznych",
    "Zbieżność modelu potwierdzona",
  ],
  [
    "Agregacja wyników analizy",
    "Wyznaczanie rekomendacji technicznej",
    "Generowanie zestawienia parametrów",
    "Podpisywanie raportu sumą kontrolną SHA-256",
    "Finalizacja raportu",
  ],
];

const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec",
  "sierpień", "wrzesień", "październik", "listopad", "grudzień"];

// ---------- Pomocnicze ----------
const $ = (id) => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString("pl-PL", { minimumFractionDigits: d, maximumFractionDigits: d });
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const roundTo = (n, step) => Math.ceil(n / step) * step;

function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
  window.scrollTo(0, 0);
}

function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

// ---------- Formularz ----------
const FIELDS = ["address", "ppe", "installed", "panels", "storagePower", "storageCap", "yearProd", "yearNeed"];

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  let ok = true;
  FIELDS.forEach((f) => {
    const el = $(f);
    const bad = el.value.trim() === "" || (el.type === "number" && Number(el.value) < 0);
    el.classList.toggle("invalid", bad);
    if (bad) ok = false;
  });
  $("form-error").hidden = ok;
  if (!ok) return;

  const data = {
    address: $("address").value.trim(),
    ppe: $("ppe").value.trim().toUpperCase(),
    installed: Number($("installed").value),
    panels: Number($("panels").value),
    storagePower: Number($("storagePower").value),
    storageCap: Number($("storageCap").value),
    prod: Number($("yearProd").value),
    need: Number($("yearNeed").value),
    minutes: Math.max(0.5, Number($("duration").value) || 10),
    variant: $("variant").value,
    addPanels: Number($("addPanels").value) || 0,
    addStorage: Number($("addStorage").value) || 0,
  };
  run(data);
});

FIELDS.forEach((f) => $(f).addEventListener("input", () => $(f).classList.remove("invalid")));

// ---------- Analiza ----------
let wakeLock = null;

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch { /* brak wsparcia */ }
}

function run(d) {
  show("screen-run");
  keepAwake();

  const total = d.minutes * 60 * 1000;
  const start = Date.now();
  const weightSum = STAGES.reduce((s, x) => s + x.w, 0);

  // Granice etapów w czasie
  let acc = 0;
  const bounds = STAGES.map((s) => (acc += s.w / weightSum));

  // Wartości do komunikatów
  const prod = d.prod;
  const vars = {
    ppe: d.ppe, address: d.address,
    kwp: fmt(d.panels, 2), installed: fmt(d.installed, 2),
    cap: fmt(d.storageCap, 1), spow: fmt(d.storagePower, 1),
    prod: fmt(prod), pr: fmt(rand(0.78, 0.84), 2),
    auto: fmt(rand(24, 34), 1), use: fmt(d.variant !== "panels" ? rand(96, 99.6) : rand(71, 84), 1),
  };

  $("run-target").textContent = `PPE ${d.ppe} · ${d.address}`;
  $("stage-total").textContent = STAGES.length;
  $("stages").innerHTML = STAGES.map((s) => `<li>${s.name}</li>`).join("");
  $("console").innerHTML = "";

  const items = [...$("stages").children];
  let currentStage = -1;
  let nextLog = 0;
  const metrics = { records: 0, profiles: 0, iter: 0 };
  const chart = makeChart($("chart"));

  log(`Rozpoczęto analizę instalacji · PPE ${d.ppe}`, "info");

  const timer = setInterval(tick, 250);
  tick();

  function tick() {
    const elapsed = Date.now() - start;
    const p = Math.min(1, elapsed / total);
    const found = bounds.findIndex((b) => p < b);
    const stage = found === -1 ? STAGES.length - 1 : found;

    // Zmiana etapu
    if (stage !== currentStage) {
      if (currentStage >= 0) {
        items[currentStage].className = "done";
        log(`✔ ${STAGES[currentStage].name} – zakończono`, "ok");
      }
      for (let i = 0; i < stage; i++) items[i].className = "done";
      currentStage = stage;
      items[stage].className = "active";
      $("stage-label").textContent = STAGES[stage].name + "…";
      $("stage-num").textContent = stage + 1;
      log(`▶ ${STAGES[stage].name}`, "info");
      nextLog = Date.now() + rand(400, 1200);
    }

    // Komunikaty
    if (Date.now() >= nextLog && p < 1) {
      const line = fill(pick(LOGS[stage]), vars);
      log(line, Math.random() < 0.08 ? "warn" : "");
      // Przy długim czasie komunikaty rzadziej, przy krótkim częściej
      const pace = Math.min(1, total / 600000);
      nextLog = Date.now() + rand(700, 2600) * (0.4 + pace * 0.6);
    }

    // Metryki
    metrics.records += randInt(40, 180);
    metrics.profiles = Math.min(8760, Math.round(p * 8760 * rand(0.98, 1)));
    metrics.iter += randInt(1, 9);
    $("m-records").textContent = fmt(metrics.records);
    $("m-profiles").textContent = fmt(metrics.profiles);
    $("m-iter").textContent = fmt(metrics.iter);
    $("m-conv").textContent = fmt(Math.min(99.97, 100 * (1 - Math.exp(-5 * p)) + rand(-0.3, 0.3)), 2) + "%";

    // Postęp
    const pct = Math.floor(p * 100);
    $("percent").textContent = pct + "%";
    $("bar").style.width = p * 100 + "%";
    $("ring").style.strokeDashoffset = 326.7 * (1 - p);
    $("eta").textContent = clock(total - elapsed);
    chart.step(p);

    if (p >= 1) {
      clearInterval(timer);
      items.forEach((li) => (li.className = "done"));
      log(`✔ ${STAGES[STAGES.length - 1].name} – zakończono`, "ok");
      log("Analiza zakończona pomyślnie. Raport gotowy.", "ok");
      $("stage-label").textContent = "Analiza zakończona";
      setTimeout(() => result(d), 1500);
    }
  }
}

function fill(text, vars) {
  return text.replace(/\{(\w+)\}/g, (m, k) => {
    if (k in vars) return vars[k];
    if (k === "n") return randInt(1, 48);
    if (k === "m") return 48;
    if (k === "day") return randInt(1, 365);
    if (k === "k") return randInt(2, 37);
    if (k === "month") return pick(MONTHS);
    return m;
  });
}

function log(text, cls = "") {
  const c = $("console");
  const t = new Date().toLocaleTimeString("pl-PL");
  const row = document.createElement("div");
  row.innerHTML = `<span class="t">[${t}]</span> `;
  const msg = document.createElement("span");
  msg.className = cls;
  msg.textContent = text;
  row.appendChild(msg);
  c.appendChild(row);
  while (c.children.length > 400) c.firstChild.remove();
  c.scrollTop = c.scrollHeight;
}

// Wykres: krzywa produkcji (zielona) i zużycia (niebieska) rysowane w miarę postępu
function makeChart(canvas) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const N = 96;
  const prodPts = [], usePts = [];
  for (let i = 0; i < N; i++) {
    const h = (i / N) * 24;
    const sun = Math.max(0, Math.sin(((h - 5) / 15) * Math.PI));
    prodPts.push(sun * rand(0.75, 0.95));
    usePts.push(0.25 + 0.2 * Math.exp(-((h - 7.5) ** 2) / 3) + 0.4 * Math.exp(-((h - 19.5) ** 2) / 5) + rand(-0.03, 0.03));
  }

  function line(pts, upto, color) {
    ctx.beginPath();
    for (let i = 0; i < upto; i++) {
      const x = (i / (N - 1)) * W;
      const y = H - 14 - pts[i] * (H - 28);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  return {
    step(p) {
      // Pętla: wykres rysuje się co ~8% postępu, jakby liczył kolejne dni
      const local = (p * 12) % 1;
      const upto = Math.max(2, Math.round(local * N));
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(138,163,179,.12)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, (H / 6) * i); ctx.lineTo(W, (H / 6) * i); ctx.stroke();
      }
      line(usePts, upto, "#4fb3ff");
      line(prodPts, upto, "#3ddc84");
      ctx.fillStyle = "#3ddc84";
      ctx.font = "12px sans-serif";
      ctx.fillText("Produkcja PV", 10, 16);
      ctx.fillStyle = "#4fb3ff";
      ctx.fillText("Zużycie", 100, 16);
    },
  };
}

// ---------- Wynik ----------
function result(d) {
  wakeLock?.release?.();
  wakeLock = null;

  const card = (label, value, bad = false) =>
    `<div class="metric${bad ? " bad" : ""}"><span>${label}</span><b>${value}</b></div>`;
  // Liczba bez zbędnych zer: 12 / 12,5 / 12,75
  const num = (n) => n.toLocaleString("pl-PL", { maximumFractionDigits: 2 });

  // Wpisana wartość rozbudowy, a jeśli pole puste, wyliczona automatycznie
  const addP = d.addPanels || Math.max(1.5, roundTo(d.panels * rand(0.3, 0.45), 0.5));
  const addS = d.addStorage || Math.max(5, roundTo(Math.max(d.storageCap * 0.6, d.panels * 1.2 - d.storageCap), 2.5));

  // Z danych wpisanych na początku
  const prod = d.prod;
  const need = d.need;
  const deficit = Math.max(0, need - prod);
  const coverage = need > 0 ? (prod / need) * 100 : 100;
  const lost = Math.round(prod * rand(0.18, 0.27));

  if (d.variant === "both") {
    $("result-title").textContent = "Zbyt mała produkcja i pojemność magazynu";
    $("result-text").textContent =
      "Produkcja instalacji fotowoltaicznej nie pokrywa zapotrzebowania punktu poboru, a magazyn energii nie jest w stanie przyjąć nadwyżek z godzin szczytu produkcji. Deficyt energii jest uzupełniany poborem z sieci, a część produkcji trafia do sieci zamiast do magazynu.";
    $("result-recommend").innerHTML =
      `Rekomendacja: <b>dołożyć paneli i zwiększyć możliwości magazynowe</b> – rozbudowa generatora o około <b>${num(addP)} kWp</b> oraz rozbudowa magazynu o około <b>${num(addS)} kWh</b>.`;
    $("summary").innerHTML =
      card("Roczna produkcja PV", `${fmt(prod)} kWh`) +
      card("Roczne zapotrzebowanie", `${fmt(need)} kWh`) +
      card("Deficyt energii", `${fmt(deficit)} kWh/rok`, true) +
      card("Pokrycie zapotrzebowania", `${fmt(coverage, 1)}%`, true) +
      card("Zalecana moc paneli", `${num(d.panels + addP)} kWp`) +
      card("Zalecana pojemność", `${num(d.storageCap + addS)} kWh`);
  } else if (d.variant === "storage") {
    $("result-title").textContent = "Zbyt mała pojemność magazynu";
    $("result-text").textContent =
      "Magazyn energii osiąga pełne naładowanie zbyt wcześnie w ciągu dnia. Znaczna część wyprodukowanej energii trafia do sieci zamiast do magazynu, co obniża autokonsumpcję i opłacalność instalacji.";
    $("result-recommend").innerHTML =
      `Rekomendacja: <b>zwiększyć możliwości magazynowe</b> – rozbudowa magazynu o około <b>${num(addS)} kWh</b>.`;
    $("summary").innerHTML =
      card("Obecna pojemność", `${num(d.storageCap)} kWh`) +
      card("Wykorzystanie pojemności", `${fmt(rand(97, 99.8), 1)}%`, true) +
      card("Energia niezmagazynowana", `${fmt(lost)} kWh/rok`, true) +
      card("Roczna produkcja PV", `${fmt(prod)} kWh`) +
      card("Moc magazynu", `${num(d.storagePower)} kW`) +
      card("Zalecana pojemność", `${num(d.storageCap + addS)} kWh`);
  } else {
    $("result-title").textContent = "Zbyt mała produkcja energii";
    $("result-text").textContent =
      "Produkcja instalacji fotowoltaicznej nie pokrywa zapotrzebowania punktu poboru. Magazyn energii nie jest w pełni ładowany, a deficyt energii jest uzupełniany poborem z sieci.";
    $("result-recommend").innerHTML =
      `Rekomendacja: <b>dołożyć paneli i zwiększyć moc instalacji</b> – rozbudowa generatora o około <b>${num(addP)} kWp</b>.`;
    $("summary").innerHTML =
      card("Roczna produkcja PV", `${fmt(prod)} kWh`) +
      card("Roczne zapotrzebowanie", `${fmt(need)} kWh`) +
      card("Deficyt energii", `${fmt(deficit)} kWh/rok`, true) +
      card("Pokrycie zapotrzebowania", `${fmt(coverage, 1)}%`, true) +
      card("Obecna moc paneli", `${num(d.panels)} kWp`) +
      card("Zalecana moc paneli", `${num(d.panels + addP)} kWp`);
  }

  $("foot-date").textContent = new Date().toLocaleString("pl-PL");
  $("foot").hidden = false;
  show("screen-result");
}

$("btn-again").addEventListener("click", () => {
  $("foot").hidden = true;
  show("screen-form");
});
$("btn-print").addEventListener("click", () => window.print());
