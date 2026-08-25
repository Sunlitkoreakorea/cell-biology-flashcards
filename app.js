const page = document.body.dataset.page;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------------- Home page ---------------- */
if (page === "home") {
  fetch("data/decks.json")
    .then((r) => r.json())
    .then((decks) => {
      const grid = document.getElementById("deckGrid");
      grid.innerHTML = "";
      if (!decks.length) {
        grid.appendChild(el("div", "empty-note", "아직 추가된 PDF가 없어요."));
        return;
      }
      decks.forEach((d) => {
        const a = el("a", "deck-card");
        a.href = `study.html?deck=${encodeURIComponent(d.id)}`;
        a.appendChild(el("div", "chapter-tag", d.chapter));
        a.appendChild(el("h3", null, d.title));
        a.appendChild(el("div", "count", `${d.count}개 항목`));
        grid.appendChild(a);
      });
    });
}

/* ---------------- Study page ---------------- */
if (page === "study") {
  const params = new URLSearchParams(location.search);
  const deckId = params.get("deck");

  fetch("data/decks.json")
    .then((r) => r.json())
    .then((decks) => {
      const meta = decks.find((d) => d.id === deckId);
      if (!meta) {
        document.getElementById("deckTitle").textContent = "덱을 찾을 수 없어요";
        return;
      }
      document.getElementById("deckTitle").textContent = `${meta.chapter} · ${meta.title}`;
      return fetch(meta.file).then((r) => r.json());
    })
    .then((deck) => {
      if (!deck) return;
      document.getElementById("deckSubtitle").textContent = `총 ${deck.organisms.length}개 모델생물체 · 출처: ${deck.source}`;
      initModes();
      initCards(deck.organisms);
      initMatch(deck.organisms);
      initTable(deck.organisms);
    });

  function initModes() {
    const tabs = document.querySelectorAll(".mode-tabs button");
    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        tabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
        document.getElementById(`panel-${btn.dataset.mode}`).classList.add("active");
      });
    });
  }

  /* ---- Flashcard mode ---- */
  function initCards(organisms) {
    let order = organisms.map((_, i) => i);
    let idx = 0;
    let direction = "name2sci"; // name2sci | sci2name
    let flipped = false;

    const cardEl = document.getElementById("flashcard");
    const frontEl = document.getElementById("flashFront");
    const backEl = document.getElementById("flashBack");
    const progressEl = document.getElementById("cardProgress");
    const btnDirection = document.getElementById("btnDirection");
    const btnShuffle = document.getElementById("btnShuffle");
    const btnPrev = document.getElementById("btnPrev");
    const btnNext = document.getElementById("btnNext");

    function infoBlock(label, valueHtml) {
      const b = el("div", "info-block");
      b.appendChild(el("div", "label", label));
      const v = el("div", "value");
      v.innerHTML = valueHtml;
      b.appendChild(v);
      return b;
    }

    function listHtml(items) {
      return "<ul>" + items.map((i) => `<li>${i}</li>`).join("") + "</ul>";
    }

    function render() {
      const o = organisms[order[idx]];
      flipped = false;
      cardEl.classList.remove("flipped");
      progressEl.textContent = `${idx + 1} / ${organisms.length}`;

      frontEl.innerHTML = "";
      const eyebrow = el("div", "eyebrow", direction === "name2sci" ? "모델생물체" : "학명");
      const main = el("div", "main-text", direction === "name2sci" ? o.koreanName : o.scientificName);
      if (direction === "sci2name") main.style.fontStyle = "italic";
      frontEl.appendChild(eyebrow);
      frontEl.appendChild(main);
      frontEl.appendChild(el("div", "hint", "클릭 또는 스페이스바로 뒤집기"));

      backEl.innerHTML = "";
      const backHeader = el("div", "info-block");
      const headerLabel = el("div", "eyebrow", direction === "name2sci" ? "학명 / 분류군" : "모델생물체 / 분류군");
      const headerMain = el("div", "main-text", direction === "name2sci" ? o.scientificName : o.koreanName);
      headerMain.style.fontSize = "1.25rem";
      if (direction === "name2sci") headerMain.style.fontStyle = "italic";
      backHeader.appendChild(headerLabel);
      backHeader.appendChild(headerMain);
      backHeader.appendChild(el("div", "sub-text", o.taxon));
      backEl.appendChild(backHeader);

      backEl.appendChild(infoBlock("세대주기 / 특징", `${o.cycle}` + (o.features.length ? listHtml(o.features) : "")));
      backEl.appendChild(infoBlock("핵심 유용성", o.keyUses));

      if (o.special && o.special.length) {
        const sb = el("div", "special-block");
        sb.appendChild(el("div", "label", "★ 선생님이 강조한 추가 특징"));
        const v = el("div", "value");
        v.innerHTML = listHtml(o.special);
        sb.appendChild(v);
        backEl.appendChild(sb);
      }
    }

    function toggleFlip() {
      flipped = !flipped;
      cardEl.classList.toggle("flipped", flipped);
    }

    cardEl.addEventListener("click", toggleFlip);
    document.addEventListener("keydown", (e) => {
      if (!document.getElementById("panel-cards").classList.contains("active")) return;
      if (e.code === "Space") { e.preventDefault(); toggleFlip(); }
      if (e.code === "ArrowRight") btnNext.click();
      if (e.code === "ArrowLeft") btnPrev.click();
    });

    btnNext.addEventListener("click", () => { idx = (idx + 1) % organisms.length; render(); });
    btnPrev.addEventListener("click", () => { idx = (idx - 1 + organisms.length) % organisms.length; render(); });
    btnShuffle.addEventListener("click", () => { order = shuffle(order); idx = 0; render(); });
    btnDirection.addEventListener("click", () => {
      direction = direction === "name2sci" ? "sci2name" : "name2sci";
      btnDirection.textContent = direction === "name2sci" ? "방향: 이름→학명" : "방향: 학명→이름";
      render();
    });

    render();
  }

  /* ---- Matching game ---- */
  function initMatch(organisms) {
    const area = document.getElementById("matchArea");
    const statsEl = document.getElementById("matchStats");
    const btnRestart = document.getElementById("btnMatchRestart");
    let matched = 0;
    let attempts = 0;
    let startTime = Date.now();
    let selectedLeft = null;
    let selectedRight = null;
    let locked = false;

    function build() {
      matched = 0;
      attempts = 0;
      startTime = Date.now();
      selectedLeft = null;
      selectedRight = null;
      locked = false;
      area.innerHTML = "";

      const board = el("div", "match-board");
      const leftCol = el("div", "match-col left");
      const rightCol = el("div", "match-col right");

      const leftOrder = shuffle(organisms);
      const rightOrder = shuffle(organisms);

      leftOrder.forEach((o) => {
        const item = el("button", "match-item", o.koreanName);
        item.dataset.id = o.id;
        item.addEventListener("click", () => onPick("left", item, o.id));
        leftCol.appendChild(item);
      });
      rightOrder.forEach((o) => {
        const item = el("button", "match-item", o.scientificName);
        item.dataset.id = o.id;
        item.addEventListener("click", () => onPick("right", item, o.id));
        rightCol.appendChild(item);
      });

      board.appendChild(leftCol);
      board.appendChild(rightCol);
      area.appendChild(board);
      updateStats();
    }

    function updateStats() {
      statsEl.textContent = `맞춘 개수: ${matched} / ${organisms.length} · 시도: ${attempts}`;
    }

    function onPick(side, itemEl, id) {
      if (locked) return;
      if (itemEl.classList.contains("correct")) return;

      if (side === "left") {
        if (selectedLeft) selectedLeft.el.classList.remove("selected");
        selectedLeft = { el: itemEl, id };
        itemEl.classList.add("selected");
      } else {
        if (selectedRight) selectedRight.el.classList.remove("selected");
        selectedRight = { el: itemEl, id };
        itemEl.classList.add("selected");
      }

      if (selectedLeft && selectedRight) {
        attempts++;
        locked = true;
        const isMatch = selectedLeft.id === selectedRight.id;
        if (isMatch) {
          selectedLeft.el.classList.remove("selected");
          selectedRight.el.classList.remove("selected");
          selectedLeft.el.classList.add("correct");
          selectedRight.el.classList.add("correct");
          matched++;
          selectedLeft = null;
          selectedRight = null;
          locked = false;
          updateStats();
          if (matched === organisms.length) finish();
        } else {
          selectedLeft.el.classList.add("wrong");
          selectedRight.el.classList.add("wrong");
          setTimeout(() => {
            selectedLeft.el.classList.remove("selected", "wrong");
            selectedRight.el.classList.remove("selected", "wrong");
            selectedLeft = null;
            selectedRight = null;
            locked = false;
            updateStats();
          }, 450);
        }
      }
    }

    function finish() {
      const seconds = Math.round((Date.now() - startTime) / 1000);
      const done = el("div", "match-complete");
      done.appendChild(el("div", "big", "🎉 모두 맞췄어요!"));
      done.appendChild(el("div", null, `시도 횟수 ${attempts}회 · ${seconds}초`));
      const retry = el("button", "primary", "다시 섞어서 풀기");
      retry.style.marginTop = "16px";
      retry.addEventListener("click", build);
      done.appendChild(retry);
      area.appendChild(done);
    }

    btnRestart.addEventListener("click", build);
    build();
  }

  /* ---- Table view ---- */
  function initTable(organisms) {
    const table = document.getElementById("refTable");
    table.innerHTML = "";
    const thead = el("thead");
    const headRow = el("tr");
    ["모델생물체", "학명 / 분류군", "세대주기 / 특징", "핵심 유용성"].forEach((h) => headRow.appendChild(el("th", null, h)));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = el("tbody");
    organisms.forEach((o) => {
      const tr = el("tr");

      const tdName = el("td", null, o.koreanName);
      if (o.special) tdName.appendChild(el("div", "special-tag", "★ 추가 특징"));
      tr.appendChild(tdName);

      const tdSci = el("td", "sci");
      tdSci.innerHTML = `${o.scientificName}<br><span style="font-style:normal;color:var(--text-muted);font-size:0.8rem">${o.taxon}</span>`;
      tr.appendChild(tdSci);

      const tdCycle = el("td");
      tdCycle.innerHTML = `${o.cycle}` + (o.features.length ? "<ul>" + o.features.map((f) => `<li>${f}</li>`).join("") + "</ul>" : "");
      tr.appendChild(tdCycle);

      const tdUse = el("td", null, o.keyUses);
      tr.appendChild(tdUse);

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
  }
}
