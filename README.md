# PLAYSTEAM 홈페이지

Eleventy 3.1.2 기반의 플레이스팀 홈페이지입니다. 콘텐츠 원본은 Supabase `roota-content` 프로젝트의 `homepage` 스키마입니다.

## 실행

Node.js 20 이상에서:

```sh
npm ci
npm start
```

```sh
npm test
npm run build
npm run verify
```

`npm run build`는 공개 읽기 전용 RPC `homepage_snapshot`을 호출하여 JSON 설정, 공개 기사, 원본 이미지 파일을 내려받고 `_site/`에 정적 홈페이지를 생성합니다. 다운로드나 이미지 해시 검증에 실패하면 빌드가 중단됩니다. 데이터가 없는 경우 예전 저장본으로 대신 빌드하지 않습니다. 빌드 전에 기존 결과물을 지워 공개 해제한 기사가 남지 않게 합니다.

`supabase.public.json`에는 프로젝트 URL과 **publishable key**만 들어 있습니다. 이 키는 공개 가능한 식별자이며, 실제 접근은 DB 권한과 RLS 정책으로 제한됩니다. 서비스 키·DB 비밀번호는 사용하지 않습니다. 필요하면 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` 환경변수로 대체할 수 있습니다.

## 데이터 관리

| 테이블 | 빌드 데이터 |
|---|---|
| `homepage.data_files` | `data` 컬럼의 audiences, boxes, home, programs, site, trends |
| `homepage.articles` | `published=true`인 행의 `frontmatter`, `body_markdown` |
| `homepage.media_assets` | 이미지 `content` 바이너리, 경로, 크기, SHA-256 |

빌드는 원문 백업 컬럼 대신 현재 `data`와 `frontmatter`를 읽습니다. 기존 이관 테이블의 무결성 제약조건 때문에 JSON 데이터를 편집할 때는 `raw_content`와 `source_sha256`도 함께 일치시켜야 합니다. 기사 `frontmatter.published=false`는 다음 빌드부터 제외됩니다. 생성된 기사 메타데이터 컬럼(`title`, `published` 등)은 `frontmatter`에서 자동 계산됩니다.

### 선생님 글쓰기

`/admin/`에서 기존 LMS 이메일과 비밀번호로 로그인합니다. LMS의 `authContent` 권한이 있는 선생님은 제목·소개·본문·사진을 편집하고 **저장하기**로 완료합니다. 공개/비공개 또는 별도 발행 단계는 없습니다. 기존 사진형·사진 세 장·인용문·숫자형 글과 목록 사진 비율을 지원합니다.

글과 새 사진은 한 트랜잭션으로 저장됩니다. 이전 내용은 `homepage.article_revisions`에 기록하고, 동시에 수정한 경우 원본 해시를 비교해 덮어쓰기를 차단합니다. 기존 원본의 제외된 9개 글과 편집 화면에서 다루지 않는 메타데이터는 유지합니다.

### 저장 내용의 홈페이지 반영

Vercel에서는 `api/page.js`가 매 방문 시 공개 읽기 RPC `homepage_content`를 읽고 **기존 Nunjucks 템플릿과 공통 필터**로 페이지를 만듭니다. 글을 저장한 뒤 새로 방문하면 빌드 없이 변경된 내용을 볼 수 있습니다. 새 사진은 `api/image.js`로 읽습니다. 브라우저용 서비스 키나 배포 훅은 필요하지 않습니다.

Eleventy 정적 빌드와 GitHub Pages는 기존처럼 빌드 당시의 스냅샷입니다. 즉시 반영은 Vercel의 함수/라우팅 설정이 적용된 환경에서 동작합니다. `npm start` 역시 정적 개발 서버입니다.

### 백엔드 적용

기존 `roota-be` 백엔드에 `src/homepage.ts`, `src/function/homepageContent.ts`와 `/api/homepage` 라우트를 추가했습니다. 기존 JWT 검증에 더해 요청마다 현재 EDITOR 계정의 `authContent`를 확인합니다. 프런트는 `https://api.playsteam.org/api/login/editor`와 `/api/homepage`를 사용합니다. 로그인 토큰은 탭의 sessionStorage에만 보관하며 비밀번호는 저장하지 않습니다.

DB 정의는 `database/homepage-editor.sql`, `database/homepage-live-read.sql`입니다. `roota-content`에는 이미 적용했습니다. 관리자 RPC는 서버 역할만 실행할 수 있고 공개 읽기 권한에는 쓰기 권한을 추가하지 않았습니다. 홈페이지와 백엔드 코드가 모두 운영에 적용되어야 실제 계정으로 사용할 수 있습니다.

검증: `npm test`, `npm run build`, `npm run verify`. 마지막 단계는 기존 정적 페이지와 실시간 렌더링의 본문 HTML 일치, 새 글의 빌드 없는 조회, 입력값 HTML 이스케이프도 확인합니다.

## GitHub Actions

코드를 `main`에 올리면 Supabase 데이터를 읽어 테스트·빌드·링크 검증을 실행하고 Pages 아티팩트를 만듭니다. DB만 수정한 경우 Actions의 **홈페이지 빌드 및 배포 → Run workflow**를 실행합니다.

실제 GitHub Pages 공개는 저장소 Settings → Pages에서 Source를 GitHub Actions로 설정한 뒤, Run workflow의 `deploy`를 켜서 실행합니다. 이 워크플로의 일반 push 작업은 검증과 아티팩트 생성만 수행합니다. 운영 홈페이지 `https://playsteam.org`는 별도로 연결된 Vercel의 main 자동 배포를 사용합니다.

프로젝트 Pages 기본 경로는 `/playsteam_webstie/`입니다. 루트 도메인 배포 시 `SITE_PATH_PREFIX=/`로, canonical 주소는 `SITE_URL`로 지정합니다. 워크플로 설정도 같은 값으로 맞춥니다.

## 구조

- `src/`: 기존 레이아웃, Nunjucks 템플릿, CSS, JavaScript
- `scripts/sync-homepage.mjs`: Supabase 연결·다운로드·무결성 검증
- `scripts/verify-build.mjs`: 생성 페이지의 로컬 링크와 이미지 해시 검증
- `database/homepage-read-api.sql`: 공개 읽기 API와 RLS 정책 정의
- `docs/original-readme.md`: 이전 저장소의 안내 문서 (이전 배포/CMS 설명은 현재 방식과 다름)

다운로드한 콘텐츠와 이미지는 git에서 제외하며, `.cache/homepage-manifest.json`에 마지막 동기화 결과를 기록합니다.

## SEO·GEO (2026-12-13)

운영 대표 주소는 `https://www.playsteam.org`입니다. `SITE_URL`에 비-www 주소를 넣어도 이 대표 호스트로 정규화합니다. GitHub Pages의 별도 origin과 path prefix는 유지합니다.

- `/sitemap.xml`은 Vercel에서 공개 읽기 RPC와 같은 현재 콘텐츠로 생성합니다. 정적 배포는 동일 템플릿의 빌드 시점 스냅샷입니다. 행사 날짜를 수정일로 오인하지 않도록 `lastmod`는 실제 수정 시각을 공급하기 전까지 생략합니다.
- 삭제·미공개·없는 글과 경로는 404입니다. 관리자와 API는 사이트맵에 포함하지 않습니다.
- 공개 연락처는 `homepage.data_files`의 `site.contact.email`, `site.contact.phone`으로 통합합니다. 지역별 문의 카드는 표시하지 않습니다.
- 상세 서비스 설명은 `src/_data/services.js`, 실제 사례는 기존 Supabase 기사에서 읽습니다. 성과·가격·주소를 추정해 추가하지 않습니다.
- 조직·기사 JSON-LD는 본문 정보만 사용하고 HTML 구분자를 이스케이프합니다. 기존 행사 날짜를 발행일로 주장하지 않습니다.
- canonical 호스트 robots에도 기존 apex의 봇 제외 목록을 유지합니다. 검색용 봇은 기본 허용 규칙을 따르며, 관리자 인증·방화벽·DB 권한은 변경하지 않습니다.

검증: `npm test`, `npm run build`, `npm run verify`. SEO 테스트는 비공개 글 제외, 실시간 사이트맵, 404/503 응답, JSON-LD 삽입 안전성을 확인합니다.
