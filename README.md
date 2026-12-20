# 서정원 홈페이지

빌드 없이 바로 열리는 정적 사이트입니다. GitHub Pages(`main` 브랜치, `/ (root)`)로 배포합니다.

- `index.html`: 모든 글과 링크. 새 책, 글, 여행지는 주석이 달린 묶음을 복사해 추가합니다. 새 책은 위쪽 JSON-LD(검색엔진용)에도 넣습니다.
- `assets/style.css`: 색과 배치. 색은 맨 위 `:root`에서 바꿉니다.
- `assets/main.js`: 3D 첫 화면, 지구본, 마우스 효과.
- `assets/land.js`: 지구본 육지 격자. Natural Earth(퍼블릭 도메인)를 담은 world-atlas 2.0.2에서 계산했습니다.
- `assets/og.png`: 카카오톡·SNS 공유 이미지(1200×630).

- `favicon.ico`, `baenusa-favicon.svg`: 파비콘과 왼쪽 위 로고.

## 이 달의 책 바꾸기

1. `index.html`에서 `이 달의 책` 주석을 찾아 `<article class="month now">…</article>` 묶음을 복사해 맨 위에 붙입니다.
2. 지난달 묶음은 `class="month now"`를 `class="month"`로 바꿉니다.
3. 월, 제목, 저자, 글, 교보문고 링크, 표지 주소의 ISBN을 새 책으로 고칩니다.

책 추천은 `책 추천` 주석 아래의 `<li>` 한 줄을 복사해 추가합니다.

글꼴(Wanted Sans)은 jsDelivr에서, 책 표지는 교보문고 이미지 서버에서 불러옵니다.

로컬 미리보기: `python -m http.server 8123` 실행 후 http://localhost:8123
