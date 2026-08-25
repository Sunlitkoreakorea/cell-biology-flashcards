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

/* ---- Short-answer similarity grading ---- */
function normalizeAnswer(s) {
  return String(s).toLowerCase().replace(/[\s.,·()\-–—'"]/g, "");
}

function bigrams(s) {
  if (s.length < 2) return [s];
  const arr = [];
  for (let i = 0; i < s.length - 1; i++) arr.push(s.slice(i, i + 2));
  return arr;
}

function diceSimilarity(a, b) {
  if (a === b) return 1;
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.length || !B.length) return 0;
  const counts = {};
  A.forEach((g) => (counts[g] = (counts[g] || 0) + 1));
  let overlap = 0;
  B.forEach((g) => {
    if (counts[g] > 0) {
      overlap++;
      counts[g]--;
    }
  });
  return (2 * overlap) / (A.length + B.length);
}

function gradeShortAnswer(userInput, acceptList) {
  const norm = normalizeAnswer(userInput);
  if (!norm) return { correct: false, score: 0 };
  let best = 0;
  acceptList.forEach((ans) => {
    const na = normalizeAnswer(ans);
    const sim = diceSimilarity(norm, na);
    const contains = na.length > 1 && (norm.includes(na) || na.includes(norm));
    const score = contains ? Math.max(sim, 0.85) : sim;
    if (score > best) best = score;
  });
  return { correct: best >= 0.6, score: best };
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
        return null;
      }
      document.getElementById("deckTitle").textContent = `${meta.chapter} · ${meta.title}`;
      const deckPromise = fetch(meta.file).then((r) => r.json());
      const quizPromise = meta.quiz ? fetch(meta.quiz).then((r) => r.json()) : Promise.resolve(null);
      return Promise.all([deckPromise, quizPromise]).then(([deck, quiz]) => ({ meta, deck, quiz }));
    })
    .then((result) => {
      if (!result) return;
      const { meta, deck, quiz } = result;
      const cards = deck.cards;
      document.getElementById("deckSubtitle").textContent = `총 ${cards.length}개 항목 · 출처: ${deck.source}`;
      initModes();
      initCards(cards);
      initMatch(cards);
      initTable(cards);
      initExam(cards, quiz);
      initPdf(meta);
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
  function initCards(cards) {
    let order = cards.map((_, i) => i);
    let idx = 0;
    let direction = "term2aka"; // term2aka | aka2term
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
      const o = cards[order[idx]];
      flipped = false;
      cardEl.classList.remove("flipped");
      progressEl.textContent = `${idx + 1} / ${cards.length}`;

      frontEl.innerHTML = "";
      const eyebrow = el("div", "eyebrow", direction === "term2aka" ? "용어" : "정식 명칭");
      const main = el("div", "main-text", direction === "term2aka" ? o.term : o.aka);
      if (direction === "aka2term") main.style.fontStyle = "italic";
      frontEl.appendChild(eyebrow);
      frontEl.appendChild(main);
      frontEl.appendChild(el("div", "hint", "클릭 또는 스페이스바로 뒤집기"));

      backEl.innerHTML = "";
      const backHeader = el("div", "info-block");
      const headerLabel = el("div", "eyebrow", direction === "term2aka" ? "정식 명칭 / 분류" : "용어 / 분류");
      const headerMain = el("div", "main-text", direction === "term2aka" ? o.aka : o.term);
      headerMain.style.fontSize = "1.25rem";
      if (direction === "term2aka") headerMain.style.fontStyle = "italic";
      backHeader.appendChild(headerLabel);
      backHeader.appendChild(headerMain);
      backHeader.appendChild(el("div", "sub-text", o.category));
      backEl.appendChild(backHeader);

      backEl.appendChild(infoBlock("요약 / 특징", `${o.summary}` + (o.details && o.details.length ? listHtml(o.details) : "")));
      backEl.appendChild(infoBlock("핵심 포인트", o.keyPoint));

      if (o.special && o.special.length) {
        const sb = el("div", "special-block");
        sb.appendChild(el("div", "label", "★ 선생님이 강조한 포인트"));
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

    btnNext.addEventListener("click", () => { idx = (idx + 1) % cards.length; render(); });
    btnPrev.addEventListener("click", () => { idx = (idx - 1 + cards.length) % cards.length; render(); });
    btnShuffle.addEventListener("click", () => { order = shuffle(order); idx = 0; render(); });
    btnDirection.addEventListener("click", () => {
      direction = direction === "term2aka" ? "aka2term" : "term2aka";
      btnDirection.textContent = direction === "term2aka" ? "방향: 용어→정식명칭" : "방향: 정식명칭→용어";
      render();
    });

    render();
  }

  /* ---- Matching game ---- */
  function initMatch(cards) {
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

      const leftOrder = shuffle(cards);
      const rightOrder = shuffle(cards);

      leftOrder.forEach((o) => {
        const item = el("button", "match-item", o.term);
        item.dataset.id = o.id;
        item.addEventListener("click", () => onPick("left", item, o.id));
        leftCol.appendChild(item);
      });
      rightOrder.forEach((o) => {
        const item = el("button", "match-item", o.aka);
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
      statsEl.textContent = `맞춘 개수: ${matched} / ${cards.length} · 시도: ${attempts}`;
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
          if (matched === cards.length) finish();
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
  function initTable(cards) {
    const table = document.getElementById("refTable");
    table.innerHTML = "";
    const thead = el("thead");
    const headRow = el("tr");
    ["용어", "정식 명칭 / 분류", "요약 / 특징", "핵심 포인트"].forEach((h) => headRow.appendChild(el("th", null, h)));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = el("tbody");
    cards.forEach((o) => {
      const tr = el("tr");

      const tdName = el("td", null, o.term);
      if (o.special) tdName.appendChild(el("div", "special-tag", "★ 추가 포인트"));
      tr.appendChild(tdName);

      const tdSci = el("td", "sci");
      tdSci.innerHTML = `${o.aka}<br><span style="font-style:normal;color:var(--text-muted);font-size:0.8rem">${o.category}</span>`;
      tr.appendChild(tdSci);

      const tdCycle = el("td");
      tdCycle.innerHTML = `${o.summary}` + (o.details && o.details.length ? "<ul>" + o.details.map((f) => `<li>${f}</li>`).join("") + "</ul>" : "");
      tr.appendChild(tdCycle);

      const tdUse = el("td", null, o.keyPoint);
      tr.appendChild(tdUse);

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
  }

  /* ---- Exam mode: matching-select + tagged multiple choice + short answer ---- */
  function initExam(cards, quiz) {
    const area = document.getElementById("examArea");
    area.innerHTML = "";

    if (!quiz) {
      area.appendChild(el("div", "empty-note", "이 덱에는 아직 예상 문제가 없어요."));
      return;
    }

    function groupByCategory(items) {
      const map = new Map();
      items.forEach((it) => {
        const cat = it.category || "기타";
        if (!map.has(cat)) map.set(cat, []);
        map.get(cat).push(it);
      });
      return map;
    }

    area.appendChild(el("div", "exam-section-title", "1. 짝 맞추기 (용어 ↔ 정식 명칭)"));
    const matchOrder = shuffle(cards);
    const akaOptions = shuffle(cards.map((o) => o.aka));
    matchOrder.forEach((o, i) => {
      const row = el("div", "exam-q");
      row.dataset.kind = "match";
      row.appendChild(el("div", "q-num", `Q${i + 1}`));
      const line = el("div", "match-row");
      line.appendChild(el("div", "m-name", o.term));
      line.appendChild(el("div", "m-icon", "→"));
      const select = document.createElement("select");
      select.className = "match-select";
      select.appendChild(new Option("정식 명칭 선택…", ""));
      akaOptions.forEach((s) => select.appendChild(new Option(s, s)));
      select.dataset.correct = o.aka;
      line.appendChild(select);
      row.appendChild(line);
      row.appendChild(el("div", "feedback-line", ""));
      area.appendChild(row);
    });

    area.appendChild(el("div", "exam-section-title", "2. 객관식"));
    const mcGroups = groupByCategory(quiz.multipleChoice || []);
    const jumpRow = el("div", "toolbar-buttons");
    if (mcGroups.size > 1) {
      jumpRow.style.flexWrap = "wrap";
      jumpRow.style.marginBottom = "14px";
      Array.from(mcGroups.keys()).forEach((cat) => {
        const chip = el("button", "chip", cat);
        const anchorId = `mc-cat-${cat.replace(/[^가-힣a-zA-Z0-9]/g, "")}`;
        chip.addEventListener("click", () => {
          document.getElementById(anchorId)?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        chip.dataset.anchor = anchorId;
        jumpRow.appendChild(chip);
      });
      area.appendChild(jumpRow);
    }

    let mcCounter = 0;
    mcGroups.forEach((items, cat) => {
      const anchorId = `mc-cat-${cat.replace(/[^가-힣a-zA-Z0-9]/g, "")}`;
      const catTitle = el("div", "exam-section-title", cat);
      catTitle.id = anchorId;
      catTitle.style.fontSize = "0.92rem";
      catTitle.style.marginTop = "20px";
      catTitle.style.color = "var(--text-muted)";
      area.appendChild(catTitle);

      items.forEach((q) => {
        mcCounter++;
        const box = el("div", "exam-q");
        box.dataset.kind = "mc";
        box.dataset.correct = q.answer;
        box.appendChild(el("div", "q-num", `Q${mcCounter}`));
        box.appendChild(el("div", "q-text", q.question));
        const list = el("div", "choice-list");
        const name = `mc-${mcCounter}`;
        q.choices.forEach((c) => {
          const label = el("label", "choice-item");
          const input = document.createElement("input");
          input.type = "radio";
          input.name = name;
          input.value = c;
          label.appendChild(input);
          label.appendChild(document.createTextNode(c));
          label.addEventListener("click", () => {
            list.querySelectorAll(".choice-item").forEach((li) => li.classList.remove("picked"));
            label.classList.add("picked");
          });
          list.appendChild(label);
        });
        box.appendChild(list);
        box.appendChild(el("div", "feedback-line", ""));
        area.appendChild(box);
      });
    });

    area.appendChild(el("div", "exam-section-title", "3. 서술형 (단답)"));
    const saGroups = groupByCategory(quiz.shortAnswer || []);
    let saCounter = 0;
    saGroups.forEach((items, cat) => {
      const catTitle = el("div", "exam-section-title", cat);
      catTitle.style.fontSize = "0.92rem";
      catTitle.style.marginTop = "20px";
      catTitle.style.color = "var(--text-muted)";
      area.appendChild(catTitle);

      items.forEach((q) => {
        saCounter++;
        const box = el("div", "exam-q");
        box.dataset.kind = "sa";
        box.appendChild(el("div", "q-num", `Q${saCounter}`));
        box.appendChild(el("div", "q-text", q.question));
        const input = document.createElement("input");
        input.type = "text";
        input.className = "short-input";
        input.placeholder = "답을 입력하세요";
        input.dataset.accept = JSON.stringify(q.accept);
        box.appendChild(input);
        box.appendChild(el("div", "feedback-line", ""));
        area.appendChild(box);
      });
    });

    const summary = el("div", "score-summary");
    const totalEl = el("div", "total", "채점하기를 눌러 결과를 확인하세요");
    const btnRow = el("div");
    const gradeBtn = el("button", "primary", "채점하기");
    const resetBtn = el("button", "secondary", "다시 풀기");
    resetBtn.style.marginLeft = "8px";
    btnRow.appendChild(gradeBtn);
    btnRow.appendChild(resetBtn);
    summary.appendChild(totalEl);
    summary.appendChild(btnRow);
    area.appendChild(summary);

    gradeBtn.addEventListener("click", () => {
      let correctCount = 0;
      let total = 0;

      area.querySelectorAll('.exam-q[data-kind="match"]').forEach((row) => {
        total++;
        const select = row.querySelector("select");
        const fb = row.querySelector(".feedback-line");
        const isCorrect = select.value !== "" && select.value === select.dataset.correct;
        row.classList.remove("graded", "correct", "wrong");
        row.classList.add("graded", isCorrect ? "correct" : "wrong");
        if (isCorrect) {
          correctCount++;
          fb.textContent = "정답";
          fb.className = "feedback-line correct";
        } else {
          fb.textContent = `오답 · 정답: ${select.dataset.correct}`;
          fb.className = "feedback-line wrong";
        }
      });

      area.querySelectorAll('.exam-q[data-kind="mc"]').forEach((box) => {
        total++;
        const correct = box.dataset.correct;
        const picked = box.querySelector('input[type="radio"]:checked');
        const fb = box.querySelector(".feedback-line");
        box.querySelectorAll(".choice-item").forEach((li) => {
          const input = li.querySelector("input");
          li.classList.remove("correct-choice", "wrong-choice");
          if (input.value === correct) li.classList.add("correct-choice");
          else if (picked && input.value === picked.value) li.classList.add("wrong-choice");
        });
        const isCorrect = !!picked && picked.value === correct;
        box.classList.remove("graded", "correct", "wrong");
        box.classList.add("graded", isCorrect ? "correct" : "wrong");
        if (isCorrect) {
          correctCount++;
          fb.textContent = "정답";
          fb.className = "feedback-line correct";
        } else {
          fb.textContent = picked ? `오답 · 정답: ${correct}` : `무응답 · 정답: ${correct}`;
          fb.className = "feedback-line wrong";
        }
      });

      area.querySelectorAll('.exam-q[data-kind="sa"]').forEach((box) => {
        total++;
        const input = box.querySelector("input");
        const accept = JSON.parse(input.dataset.accept);
        const fb = box.querySelector(".feedback-line");
        const result = gradeShortAnswer(input.value, accept);
        box.classList.remove("graded", "correct", "wrong");
        box.classList.add("graded", result.correct ? "correct" : "wrong");
        if (result.correct) {
          correctCount++;
          fb.textContent = `정답으로 인정 (유사도 ${Math.round(result.score * 100)}%)`;
          fb.className = "feedback-line correct";
        } else {
          fb.textContent = `오답 (유사도 ${Math.round(result.score * 100)}%) · 모범답안: ${accept[0]}`;
          fb.className = "feedback-line wrong";
        }
      });

      totalEl.textContent = `${correctCount} / ${total} 정답`;
      summary.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    resetBtn.addEventListener("click", () => initExam(cards, quiz));
  }

  /* ---- Original PDF viewer ---- */
  function initPdf(meta) {
    const area = document.getElementById("pdfArea");
    area.innerHTML = "";
    if (!meta.pdf) {
      area.appendChild(el("div", "empty-note", "이 덱에는 등록된 원본 PDF가 없어요."));
      return;
    }
    const toolbar = el("div", "pdf-toolbar");
    toolbar.appendChild(el("div", "pdf-name", meta.pdfName || meta.pdf));
    const link = el("a", "chip", "새 탭에서 열기");
    link.href = meta.pdf;
    link.target = "_blank";
    link.rel = "noopener";
    toolbar.appendChild(link);
    area.appendChild(toolbar);

    const frame = document.createElement("iframe");
    frame.className = "pdf-frame";
    frame.src = meta.pdf;
    area.appendChild(frame);
  }
}
