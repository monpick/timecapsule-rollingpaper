# 모아캡슐 · MoaCapsule
### 개봉일까지 잠기는 디지털 타임캡슐 & 바로 읽는 롤링페이퍼 — 한국어/영어

친구·가족에게 **미래에 열리는 편지**를 모아 보내는 단일 HTML 웹앱입니다. 회원가입·설치·서버 없이
`index.html` 하나로 동작하고, 링크 하나로 초대합니다. 한국어와 영어를 완전히 지원하며
(`KO | EN`), 해외 타임존에서도 개봉일·D-Day가 어긋나지 않습니다.

배포 기준 주소: **https://monpick.github.io/timecapsule-rollingpaper/**
운영자 문의: **monpick.contact@gmail.com**

---

## 1. 다른 롤링페이퍼 사이트와 다른 점

| # | 기능 | 설명 |
|---|------|------|
| 1 | **질문 프롬프트 칩** | 편지 작성 폼 위에 "1년 뒤 우리에게 / 고마웠던 순간 / 미래의 너에게 / 지금의 나는" 칩. 한 번 누르면 문장 시작이 입력칸에 들어가고 커서가 이어집니다. (EN: *A year from now, us / A moment I'm grateful for / A word to future you / Where I am now*) |
| 2 | **진짜 초대 QR + 초대 카드 인쇄** | 캡슐을 만들면 공유 패널에 **QR이 바로 생성**되고(누르면 크게 보기), 외부 API·CDN 없이 **순수 JS로 QR을 직접 생성**합니다(바이트 모드, 오류정정 L, 버전 1~20 자동 선택, 마스크 8종 페널티 평가). OpenCV로 실제 스캔·디코드까지 검증했습니다. 테마에 맞춘 초대 카드로 인쇄하거나 QR PNG(8배율)로 저장할 수 있습니다. 링크가 QR 용량(약 858바이트)을 넘으면 **거짓 QR을 그리지 않고** 솔직하게 안내한 뒤 코드 인쇄로 대체합니다. |
| 3 | **봉인 해제 연출 + 기념집 인쇄** | 개봉된 캡슐에 처음 들어가면 봉인이 갈라지는 애니메이션(밀랍 인장·파티클, `prefers-reduced-motion` 존중)이 재생됩니다. 개봉 후에는 **기념집 인쇄/PDF 저장** — 표지 + 편지 카드가 A4로 페이지 나눠 인쇄됩니다. |

여기에 더해: 테마 4종(밤하늘·따뜻한 편지지·졸업·축하·네온 파티), 스티커 8종, D-Day 카운트다운,
개봉 전 본문 미렌더링 잠금, 작성자 미리보기 모드, 공유 링크/코드, localStorage 보관함.

---

## 2. 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 서비스 본체. CSS·JS·SVG·QR 생성기까지 인라인. `file://`에서도 동작. |
| `proxy/worker.js` | 선택 기능인 **서버 모드**용 Cloudflare Worker + KV 골격. 배포하지 않았습니다. |
| `robots.txt` | 검색·애드센스 크롤러 허용. Sitemap 주소 포함. |
| `sitemap.xml` | 한 페이지 사이트용 + `hreflang`(ko/en/x-default) 대체 링크. |
| `og-cover.png` | SNS 공유 미리보기 1200×630. |
| `preview-desktop.png` | 1440px 데스크톱 첫 화면 |
| `preview-mobile.png` | 390px 모바일 전체 화면 |
| `preview-ko-1440.png` / `preview-en-1440.png` | 한국어/영어 데스크톱 |
| `preview-ko-390.png` / `preview-en-390.png` | 한국어/영어 모바일 전체 |
| `preview-en-capsule.png` | 영어 캡슐 화면 (테마·통계) |
| `preview-en-rolling.png` | 영어 롤링페이퍼 화면 |
| `preview-en-mobile-capsule.png` | 영어 모바일 캡슐 화면 (390px) |
| `preview-seal.png` | 봉인 해제 연출 |
| `preview-print.png` | 기념집 인쇄 모드 |
| `preview-invite-qr.png` | 실제 스캔 검증에 사용한 QR |
| `tools/test_logic.py` | 순수 로직 단위 테스트 (QuickJS, 3개 타임존) |
| `tools/test_worker.py` | Worker 코어 테스트 (Chromium + KV mock) |
| `tools/test_playwright.py` | 해상도·언어·기능 종합 검증 |

---

## 3. 한국어 / 영어

- 헤더의 **`KO | EN`** 버튼으로 즉시 전환합니다. 선택은 `localStorage`에 저장됩니다.
- 첫 방문에 저장값이 없으면 `navigator.language`를 보고 `ko*`가 아니면 **자동으로 영어**로 시작합니다.
- `?lang=ko` / `?lang=en` 으로 강제할 수 있습니다(공유·검증용). 언어를 직접 바꾸면 주소의 `lang` 값도 함께 바뀌어 새로고침해도 유지됩니다.
- 공유 링크에는 `?lang`을 넣지 않습니다. 받는 사람은 자기 브라우저 언어로 열립니다. `<html lang>`·`<title>`·`meta description`도 함께 바뀝니다.
- 화면 문구, 플레이스홀더, 버튼, 토스트·검증 오류, D-Day 잠금 문구, 테마명, 스티커명, 개인정보처리방침, 서비스 소개·면책, FAQ, 인쇄물(기념집·초대 카드)까지 **모두 사전(`I18N`)** 을 거칩니다.
- 영어 모드에서 UI에 한글이 남지 않는지 Playwright가 검사합니다(사용자가 입력한 제목·편지는 원문 유지).
- 브랜드는 `모아캡슐`(KO) / `MoaCapsule`(EN)로 표기하고, 부제에 다른 이름과 `Time Capsule · Rolling Paper`를 함께 둡니다.

### 타임존
- 개봉일은 사용자가 고른 **현지 시각**을 epoch(ms)로 저장하고, 보는 사람의 기기 시간대로 표시합니다.
- 날짜 입력은 문자열 파싱(`new Date('YYYY-MM-DD')`의 UTC 해석)을 피하고 연·월·일을 직접 조립합니다.
- 표시되는 개봉일에는 `(UTC+9)` 같은 오프셋을 붙여, 다른 나라에서 볼 때 기준이 분명합니다.
- D-Day는 순수 ms 차이로 계산하므로 서머타임·타임존과 무관합니다. 테스트를 `Asia/Seoul`·`America/New_York`·`UTC`에서 동일하게 통과합니다.

---

## 4. 저장·공유 구조 (정직성)

| 모드 | 동작 | 화면 표시 |
| --- | --- | --- |
| **내 브라우저 저장 모드(기본)** | 캡슐·편지를 `localStorage`에만 저장. 서버 전송 없음. | `내 브라우저 저장 모드` 배지 |
| **공유 링크/코드** | 캡슐+편지를 JSON → UTF-8 → LZ 압축 → base64url 로 **링크 안에** 담습니다. 받은 사람은 자기 브라우저에서 열고 편지를 더할 수 있습니다. | 링크 길이·경고 표시 |
| **서버 연결 모드(선택)** | `index.html`의 `API_PROXY_URL`을 채우면 Worker와 통신. 실시간 다중 참여. | `서버 연결 모드` 배지 |

정직하게 알리는 것들:
- 링크를 받은 사람이 남긴 편지는 **그 사람 브라우저에만** 쌓입니다. 만든 사람 화면에도 보이게 하려면 새로 만들어진 **업데이트 링크**를 다시 보내야 합니다(화면에 명시).
- 링크를 아는 사람은 내용을 볼 수 있습니다(공개 게시판에 올리지 않도록 안내).
- 링크가 길어지면 일부 메신저에서 잘릴 수 있어 길이와 경고를 보여 줍니다.
- 저장이 막힌 브라우저(시크릿 모드 등)에서는 "저장 불가 모드"로 표시하고 링크 보관을 안내합니다.

### 잠금의 한계
개봉일 전에는 서버가 아니라 **화면이 본문을 그리지 않는** 방식으로 가립니다. 기기 저장소를 직접 열어 보는 경우까지 막는 암호화가 아니며, 개인정보처리방침·면책·FAQ에 그대로 적었습니다.

---

## 5. 실제 QR (외부 의존 없음)

- `index.html` 안의 `qrEncode()`가 ISO/IEC 18004 바이트 모드를 직접 구현합니다. (GF(256) RS 부호, 블록 분할·인터리브, 포맷/버전 정보 BCH, 마스크 8종 + 페널티, 조용한 영역 4)
- 검증 3중: ① 표준 라이브러리(`python-qrcode`)와 **모듈 단위 완전 일치**(버전 1/4/9, 마스크 5종 × 4개 페이로드 = 20케이스) ② OpenCV `QRCodeDetector`로 **실제 이미지 디코드 성공** ③ Playwright에서 화면의 QR을 캡처해 디코드한 값이 공유 링크와 일치.
- 용량: L 오류정정 기준 약 858바이트(버전 20)까지. 편지가 많아 링크가 길어지면 QR을 만들지 않고 사유를 표시합니다(가짜 QR 금지).

---

## 6. 기념집 인쇄 / PDF

- 개봉된 캡슐에서 **기념집 인쇄** 버튼 → 표지(제목·받는 사람·편지 수·개봉일·인쇄일) + 편지 카드가 A4로 출력됩니다.
- `@media print`에서 화면 UI를 모두 숨기고 `#printArea`만 보여 줍니다. 브라우저의 "PDF로 저장"을 쓰면 그대로 파일이 됩니다.
- 초대 카드도 같은 방식으로 A4 한 장에 인쇄되며, 카드 아래에 전체 공유 코드가 작게 인쇄됩니다.

---

## 7. 서버 모드 (선택, 배포하지 않음)

`proxy/worker.js`는 Cloudflare Worker + KV 골격입니다.

```
OPTIONS *                        CORS 프리플라이트
GET     /health                  상태 확인
POST    /capsules                캡슐 생성 → { id, ownerToken, capsule }
GET     /capsules/:id[?preview=1] 캡슐 읽기 (개봉 전 본문 미포함)
POST    /capsules/:id/messages   편지 추가
```

- CORS: `https://monpick.github.io`만 허용(그 외 403).
- 검증: 제목 40·받는 사람 20·편지 300자·스티커 0~7·본문 8KB/4KB·캡슐 300통.
- 레이트리밋: IP 해시 기준 캡슐 5/시간, 편지 10/분·60/시간 (KV 증분 — 원자적이지 않음, 주석에 명시).
- 개봉 전에는 서버가 `locked: true`로 본문을 아예 내려보내지 않습니다. 작성자 미리보기는 생성 시 받은 `X-Owner-Token` 헤더가 맞을 때만 허용.
- KV TTL: 개봉일 + 365일.

배포 방법: `wrangler kv namespace create MOA_KV` → `wrangler.toml`에 바인딩 → `wrangler deploy` → `index.html`의
`var API_PROXY_URL = 'https://<worker>.workers.dev';` 를 채우고 다시 배포. (실제 배포·검증은 하지 않았습니다.)

---

## 8. 검증 결과

| 검증 | 결과 |
| --- | --- |
| 로직 단위 테스트 (`tools/test_logic.py`) | **61/61 통과** × 3개 타임존(Asia/Seoul, America/New_York, UTC) — 코드 왕복, 손상 링크/체크섬, UTF-8·이모지, LZ 무작위 120회, base64url, 저장값 복구, 입력 검증, XSS 이스케이프, D-Day, 잠금 판정, QR 구조 |
| QR 표준 대조 | `python-qrcode`와 **20/20 모듈 완전 일치**, OpenCV 디코드 3/3 성공 |
| Worker 테스트 (`tools/test_worker.py`) | **30/30 통과** — CORS, 생성/검증, 413·429·409·404·405, 개봉 전 본문 차단, 작성자 미리보기, 롤링페이퍼 |
| Playwright (`tools/test_playwright.py`) | **108/108 통과** — KO/EN × 1920·1440·1024·768·390·360·320px 가로 오버플로우 0, 콘솔/페이지 에러 0, i18n 누락 키 0, 영어 모드 UI 한글 0, 폼·테마·모달·캡슐 생성·편지·미리보기·공유 왕복·QR 스캔·기념집 인쇄·봉인 연출·언어 전환 |

재현:
```bash
cd deliverables/timecapsule-rollingpaper
python3 -m http.server 8765 &          # 로컬 서버
python3 tools/test_logic.py
python3 tools/test_worker.py
MOA_URL=http://127.0.0.1:8765/index.html python3 tools/test_playwright.py
```

---

## 9. 배포 (GitHub Pages)

1. 새 저장소(Public) 이름을 `timecapsule-rollingpaper`로 만듭니다. (다른 이름이면 아래 명령으로 주소 일괄 변경)
   ```bash
   sed -i 's|monpick.github.io/timecapsule-rollingpaper|monpick.github.io/새-저장소이름|g' index.html sitemap.xml robots.txt
   ```
2. 이 폴더의 파일을 **하위 폴더 없이 저장소 루트**에 올립니다. (`index.html`이 루트)
3. Settings → Pages → Source: `Deploy from a branch`, Branch `main`, Folder `/ (root)` → Save.
4. 1~2분 뒤 `https://monpick.github.io/timecapsule-rollingpaper/` 확인.
5. Search Console(URL 접두어 방식)에 사이트와 `sitemap.xml` 등록.
6. 참고: 프로젝트 페이지에서는 `robots.txt`가 도메인 루트가 아니라 `/저장소/robots.txt`로 열려 검색엔진이 읽지 않습니다. 차단 규칙이 없어 손해는 없고, 사용자 페이지나 개인 도메인을 쓰면 정상 적용됩니다.

### 배포 전 3분 체크
- [ ] 저장소 이름이 `timecapsule-rollingpaper`인지 (아니면 위 sed)
- [ ] `sitemap.xml`의 `<lastmod>`를 마지막 수정일로
- [ ] 문의 메일 `monpick.contact@gmail.com`이 실제로 받는 주소인지 (3곳: 소개·개인정보·`<noscript>`)
- [ ] 애드센스 승인 후 `ads.txt` 추가 (`google.com, pub-XXXXXXXX, DIRECT, f08c47fec0942fa0`)
- [ ] 광고 코드 교체: `.ad-box` 안의 예시 문구를 `<ins class="adsbygoogle" ...>`로

---

## 10. 광고·법적 요건

- **광고 예시 슬롯**은 `AD` 라벨과 함께 상단·하단·캡슐 화면에 있습니다. 금융상품 추천·중개·모집으로 읽힐 문구는 넣지 않았고 주석으로 금지 사항을 남겼습니다(금융소비자보호법 오해 방지).
- **개인정보처리방침** 모달: 서버 미전송, localStorage, 공유 URL에 내용 포함, 링크 유출 주의, Google AdSense 쿠키, **EEA·영국·스위스 동의 절차(Google 인증 CMP, 동의 철회 방법)**, GitHub Pages 접속 기록, 아동, 이용자 권리, 문의처, 시행일. JS가 꺼졌을 때를 위한 요약은 `<noscript>`에 한국어·영어로 함께 넣었습니다.
- **서비스 소개 & 면책**: 비사업자 개인 무료 서비스, 작성 글 책임, 잠금은 암호화가 아님, 데이터 소실 가능, 삭제 요청, 금융·의료·법률 자문 아님.
- 광고·SEO 메타: `canonical`, `hreflang`, `og:*`, `twitter:card`, JSON-LD(WebApplication + FAQPage), `robots.txt`, `sitemap.xml`, `og-cover.png`.

---

## 11. 알려진 한계

- 기본 모드는 서버가 없으므로 **실시간 공동 편집이 아닙니다.** 새 편지는 업데이트 링크를 다시 보내야 공유됩니다.
- 브라우저 저장소를 지우면 로컬 캡슐이 사라집니다. 중요한 캡슐은 공유 링크·코드를 보관하세요.
- QR은 링크가 약 858바이트를 넘으면 만들 수 없습니다(안내 후 코드 인쇄로 대체).
- 잠금은 화면 가리기이며 암호화가 아닙니다.
- `proxy/worker.js`는 골격이며 실제 배포·부하 검증은 하지 않았습니다.
