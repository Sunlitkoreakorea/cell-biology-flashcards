# 세포생물학 암기 카드

강의 PDF별로 카드 학습 / 학명 매칭 게임 / 표 보기를 제공하는 정적 웹사이트입니다. 빌드 과정 없이 GitHub Pages에 바로 올릴 수 있습니다.

## 구조

```
index.html          # 덱(PDF) 목록 홈 화면
study.html           # 카드 학습 / 매칭 게임 / 표 보기 화면
app.js                # 전체 로직
style.css             # 스타일
data/decks.json       # 덱 목록 (홈 화면에 표시될 항목)
data/*.json           # 덱별 데이터 (PDF 1개 = 파일 1개)
```

## 새 PDF(덱) 추가하는 법

1. `data/<덱-id>.json` 파일을 만들고, 기존 `model-organisms.json`과 같은 형식으로 항목을 채운다.
   - `special` 필드는 선생님이 "추가로 강조한 특징"이 있는 항목에만 채운다 (없으면 `null`).
2. `data/decks.json`에 새 덱 정보를 한 줄 추가한다.
   ```json
   { "id": "덱-id", "chapter": "N차시", "title": "제목", "file": "data/덱-id.json", "count": 항목수 }
   ```
3. 그게 전부입니다 — 홈 화면과 학습 화면이 자동으로 새 덱을 인식합니다.

## 로컬에서 미리보기

`fetch()`로 JSON을 읽기 때문에 `file://`로 그냥 열면 브라우저 보안 정책 때문에 안 열립니다. 로컬 서버로 열어야 합니다.

```bash
python -m http.server 8420
```

그 다음 `http://localhost:8420` 접속.

## GitHub Pages 배포

저장소 Settings → Pages → Source를 `main` 브랜치 `/ (root)`로 설정하면 됩니다.
