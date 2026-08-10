# Markdown Converter OneNote 호환 구현 계획

**작성일:** 2026-08-10  
**대상:** Electron 28 기반 Windows 데스크톱 앱  
**목표 릴리스:** OneNote 붙여넣기 호환 MVP

## 1. 결론

첫 릴리스는 Microsoft 계정이나 Graph API 연동 없이 **`OneNote로 복사` 버튼으로 OneNote 데스크톱/웹에 붙여넣을 수 있는 HTML과 일반 텍스트를 클립보드에 제공**하는 방식으로 구현한다.

현재 `marked -> notionRenderer -> HTML -> clipboard/PDF`로 결합된 흐름을 다음처럼 바꾼다.

```text
Markdown
  -> 공통 Markdown 파싱
  -> 대상별 출력 프로필
       ├─ Preview/PDF HTML
       ├─ Notion Clipboard HTML
       └─ OneNote Clipboard HTML
  -> 대상별 버튼과 피드백
```

OneNote에 페이지를 직접 생성하는 Microsoft Graph 연동은 인증, 노트북/섹션 선택, 권한 동의, 토큰 보관과 이미지 multipart 업로드까지 필요하므로 MVP에서 제외하고 후속 단계로 둔다.

## 2. 현재 구조와 변경 필요성

### 현재 구현

| 영역 | 현재 파일 | 역할 |
| --- | --- | --- |
| 변환 진입점 | `src/renderer/src/converter/index.js` | `marked`에 Notion 렌더러를 적용해 HTML 생성 |
| HTML 렌더러 | `src/renderer/src/converter/notionRenderer.js` | 제목, 목록, 코드, 표, 링크, 이미지 등의 HTML 생성 |
| 화면 조립 | `src/renderer/src/main.js` | 미리보기, Notion 복사, PDF 저장을 연결 |
| 클립보드 UI | `src/renderer/src/components/CopyButton.js` | Notion용 HTML과 이미지 제거 Markdown 복사 |
| 클립보드 브리지 | `src/preload/index.js`, `src/main/ipc.js` | Renderer에서 Main Process의 클립보드 쓰기 호출 |
| 실제 쓰기 | `src/main/clipboardManager.js` | Electron `clipboard.write({ html, text })` 수행 |
| PDF | `src/main/pdfExporter.js` | 현재 미리보기 DOM을 PDF로 저장 |
| 테스트 | `tests/converter/notionRenderer.test.js` | Markdown 요소와 이미지 정책 검증 |

### 핵심 문제

- `convertMarkdown()`라는 공통 이름과 달리 실제 출력은 Notion 정책에 종속되어 있다.
- 미리보기/PDF와 Notion 복사가 하나의 렌더러를 공유하며 이미지 모드만 바꾼다.
- `marked.use()`를 호출할 때마다 전역 설정을 바꾸므로 대상별 변환이 늘어나면 상태 누출 위험이 커진다.
- `CopyButton`이 Notion 문구와 동작에 고정되어 재사용하기 어렵다.
- OneNote에서 실제 보존되는 표, 중첩 목록, 코드, 체크박스, 이미지 형식에 대한 회귀 기준이 없다.

## 3. 범위

### MVP 포함

- 하단 액션 영역에 `OneNote로 복사` 추가
- OneNote용 HTML 출력 프로필 구현
- HTML과 `text/plain`을 동시에 클립보드에 기록
- 제목, 문단, 굵게/기울임/취소선, 링크, 목록, 인용, 구분선, 표, 인라인 코드, 코드 블록 지원
- URL 이미지와 앱 내부 `mdc-image:*` 자산의 명시적인 OneNote 정책 적용
- 빈 문서, 복사 중, 성공, 실패 상태 처리 및 중복 클릭 방지
- Windows용 OneNote 데스크톱과 OneNote 웹에서 수동 호환성 검증
- 기존 Notion 복사와 PDF 저장 회귀 테스트
- 앱 이름과 화면 문구를 `Markdown Converter` 중심으로 일반화

### MVP 제외

- Microsoft 로그인 및 OAuth
- Microsoft Graph를 통한 노트북/섹션 조회와 페이지 직접 생성
- 기존 OneNote 페이지 수정/동기화
- 첨부 파일, 오디오, 필기, 태그 같은 OneNote 고유 기능
- macOS/iOS/Android OneNote 보장
- `.one` 파일 생성

## 4. OneNote 출력 규칙

OneNote 클립보드 입력은 공식 API 계약처럼 완전히 문서화되어 있지 않으므로, 단순하고 의미 중심인 HTML을 생성하고 실제 앱 붙여넣기 테스트로 계약을 고정한다. Microsoft Graph의 OneNote 입력 HTML 역시 표준 HTML/CSS의 일부만 지원하고 스크립트, 외부 CSS 등을 제거하므로 이 원칙은 추후 Graph 연동에도 재사용할 수 있다.

| Markdown | OneNote용 HTML | 비고 |
| --- | --- | --- |
| H1~H6 | `<h1>`~`<h6>` | 의미 태그 유지 |
| 문단 | `<p>` | 빈 문단 남발 금지 |
| 굵게/기울임 | `<strong>`, `<em>` | 기본 서식 우선 |
| 취소선 | `<span style="text-decoration:line-through">` | `<s>` 보존 여부를 수동 검증 후 확정 |
| 순서/비순서 목록 | `<ol>/<ul>/<li>` | 2단계 이상 중첩 테스트 |
| 인용 | `<blockquote>` | 미지원 클라이언트에서는 문단으로 읽혀도 내용 보존 |
| 구분선 | `<hr>` | 제거될 경우 텍스트 구분선 fallback 검토 |
| 표 | `<table><thead><tbody>...` | 병합 셀은 MVP 제외 |
| 인라인 코드 | `<code>` + 최소 inline style | 글꼴 의미를 유지하되 외부 CSS 금지 |
| 코드 블록 | `<pre><code>...</code></pre>` | 언어 메타데이터는 OneNote에서 보장하지 않음 |
| 링크 | 안전한 `http/https/mailto`의 `<a>` | 위험 프로토콜 제거 |
| 이미지 | 아래 이미지 정책 적용 | 클라이언트별 차이가 가장 큰 항목 |

### 이미지 정책

1. MVP 기본 정책은 `https` URL 이미지와 해석 가능한 `mdc-image:*` 자산을 OneNote HTML에 포함한다.
2. `javascript:`, 프로토콜 상대 URL, 제어 문자가 포함된 URL은 제거한다.
3. 내부 이미지는 현재 메모리 자산을 data URL로 해석하되, OneNote 데스크톱/웹 중 하나라도 붙여넣기에 실패하면 기능 플래그로 `이미지 제외` 정책으로 즉시 전환할 수 있게 한다.
4. 이미지가 제거될 때는 클립보드에 내부 참조나 긴 data URL을 남기지 않는다. 필요하면 alt text만 일반 텍스트로 보존한다.
5. 추후 Graph 연동에서는 로컬 이미지를 Base64 HTML로 보내지 않고 multipart 바이너리 파트와 `name:{part}` 참조로 변환한다.

## 5. 설계 변경

### 5.1 변환 계층 분리

예상 파일:

```text
src/renderer/src/converter/
  index.js
  shared/
    htmlSafety.js
  renderers/
    previewRenderer.js
    notionRenderer.js
    oneNoteRenderer.js
```

- `convertMarkdown(markdown, { target, resolveImageHref })` 또는 명시적인 `convertForPreview`, `convertForNotion`, `convertForOneNote` API를 제공한다.
- 구현 시에는 호출부의 실수를 줄이는 명시적 함수 방식을 우선한다.
- URL 검증, 속성 이스케이프, 코드 이스케이프는 `htmlSafety.js`로 이동해 대상별 렌더러가 동일한 보안 규칙을 사용한다.
- `marked.use()`의 전역 변경을 피하도록 렌더러가 지정된 별도 `Marked` 인스턴스 또는 호출 단위 파서 구성을 사용한다.
- Preview/PDF의 현재 시각 결과와 Notion의 기존 이미지 제거 정책은 그대로 유지한다.

### 5.2 클립보드 계약 일반화

Main/Preload IPC는 현재 기능으로 충분하지만 이름과 입력 검증을 일반화한다.

```javascript
window.api.writeClipboard({ html, text, target: 'onenote' })
```

- 허용 target을 `notion | onenote`로 제한한다.
- `html`과 `text`의 타입 및 최대 길이를 IPC 경계에서 검증한다.
- Renderer가 임의 IPC 채널이나 파일 시스템 API에 접근하지 않는 현재 보안 경계를 유지한다.
- 로그에는 문서 본문을 남기지 않고 target, 성공/실패, 바이트 수만 남긴다.

### 5.3 UI 컴포넌트 일반화

- `CopyButton.js`를 재사용 가능한 `ClipboardButton`으로 바꾸거나 공통 상태 머신을 추출한다.
- 하단 액션 순서는 `Notion로 복사`, `OneNote로 복사`, `PDF로 저장`으로 구성한다.
- 작은 창에서 버튼과 피드백이 잘리지 않도록 액션 바를 wrap 가능하게 하고 높이를 고정값에서 최소 높이 기반으로 변경한다.
- 앱 제목, HTML `<title>`, `package.json`의 description/productName은 특정 대상에 종속되지 않도록 `Markdown Converter`로 갱신한다. `appId` 변경은 설치/업데이트 영향이 있으므로 별도 배포 결정 후 수행한다.

## 6. 구현 단계

### Phase 0 — 호환성 스파이크 및 기준 문서 확정

- 대표 Markdown fixture를 만든다: 한글/영문, H1~H6, 중첩 목록, 체크박스, 코드, 인용, 표, 링크, URL/내부 이미지.
- 현재 HTML을 OneNote 데스크톱과 웹에 붙여넣어 요소별 보존 결과를 기록한다.
- 취소선, 코드 블록, 표 헤더, 중첩 목록, data URL 이미지의 최종 HTML 규칙을 이 결과로 확정한다.
- 완료 기준: 요소별 `지원 / fallback / 제외` 매트릭스와 스크린샷이 남아 있다.

### Phase 1 — 렌더러 구조 분리

- 공통 안전성 유틸리티를 추출한다.
- Preview, Notion, OneNote 변환 함수를 분리한다.
- 파서 상태가 호출 순서에 따라 달라지지 않게 수정한다.
- 완료 기준: Preview/Notion 기존 테스트가 유지되고, 서로 다른 target을 교차 호출해도 결과가 동일하다.

### Phase 2 — OneNote 렌더러와 테스트

- 섹션 4의 매핑 규칙을 구현한다.
- 링크와 이미지 프로토콜을 allowlist 방식으로 검증한다.
- `text/plain` fallback에서 Markdown 이미지 문법과 내부 참조가 누출되지 않도록 target별 plain-text 생성 규칙을 추가한다.
- 완료 기준: 모든 지원 요소, XSS 입력, 빈 입력, 중첩 구조, 이미지 모드를 단위 테스트로 검증한다.

### Phase 3 — 클립보드와 UI 연결

- OneNote 버튼과 상태 피드백을 추가한다.
- 공통 클립보드 IPC 계약과 payload 검증을 구현한다.
- 빈 문서에서 모든 출력 버튼이 비활성화되고, 복사 중 해당 버튼의 중복 호출이 차단되게 한다.
- 좁은 창, 고배율 디스플레이, 긴 번역 문자열에서 레이아웃을 확인한다.
- 완료 기준: 클릭 한 번으로 HTML/plain text가 기록되고 성공/실패 상태가 정확히 복구된다.

### Phase 4 — 실제 OneNote 검증

- OneNote 데스크톱과 OneNote 웹의 새 페이지에 동일 fixture를 붙여넣는다.
- 구조, 텍스트 손실, 한글 인코딩, 링크, 표, 목록, 코드, 이미지 결과를 매트릭스로 비교한다.
- 붙여넣은 내용을 다시 복사하거나 페이지를 재열어 서식이 유지되는지도 확인한다.
- 완료 기준: 필수 요소에 내용 손실이 없고, 알려진 차이는 문서화되어 있다.

### Phase 5 — 회귀, 빌드, 문서화

- `npm test`, `npm run build`를 통과시킨다.
- Notion 붙여넣기와 PDF 저장을 수동 재검증한다.
- README의 기능, 사용법, 이미지 제한, OneNote 지원 범위를 갱신한다.
- 완료 기준: 설치 빌드에서 세 출력 동작이 모두 재현되고 기존 회귀가 없다.

## 7. 테스트 계획

### 자동 테스트

| 테스트 파일 | 추가/변경 내용 |
| --- | --- |
| `tests/converter/oneNoteRenderer.test.js` | 요소별 HTML, escape, URL allowlist, 이미지 정책, 혼합 문서 |
| `tests/converter/notionRenderer.test.js` | 분리 후 기존 Notion 출력 회귀 |
| `tests/converter/converterIsolation.test.js` | Preview/Notion/OneNote 호출 순서에 따른 전역 상태 누출 방지 |
| `tests/main/clipboardManager.test.js` | HTML/text 동시 기록, 잘못된 payload 거부, 본문 비로그 확인 |
| UI 컴포넌트 테스트 | 버튼 상태 전환, 빈 입력, 중복 클릭, API 실패 처리 |

필수 보안 케이스:

- `<script>`, event handler 속성, `javascript:`/`file:` 링크와 이미지
- 따옴표와 `<`, `>`, `&`가 포함된 alt/title/link
- 비정상적으로 긴 문서와 긴 URL
- 해결되지 않은 `mdc-image:*` 참조

### 수동 호환성 매트릭스

| 환경 | 필수 | 확인 항목 |
| --- | --- | --- |
| Windows OneNote 데스크톱 최신 안정 버전 | 예 | 전체 fixture, 이미지, 재열기 후 유지 |
| Edge의 OneNote 웹 | 예 | 전체 fixture, 이미지, 브라우저 클립보드 차이 |
| Notion 데스크톱/웹 | 회귀 | 기존 버튼 결과 불변 |
| PDF | 회귀 | Preview 스타일과 이미지 출력 불변 |

## 8. 위험과 대응

| 위험 | 영향 | 대응 |
| --- | --- | --- |
| OneNote 데스크톱과 웹의 HTML 붙여넣기 차이 | 일부 서식 손실 | 의미 태그와 최소 inline style 사용, 실제 앱 매트릭스를 릴리스 게이트로 설정 |
| data URL 이미지가 클라이언트별로 다르게 처리됨 | 이미지 누락 | 이미지 기능 플래그와 alt fallback, 후속 Graph multipart 경로 제공 |
| 렌더러 전역 상태 누출 | 대상별 결과 오염 | 호출 단위 파서와 교차 호출 테스트 |
| UI 액션 증가로 작은 창에서 잘림 | 사용성 저하 | wrap 가능한 액션 바와 반응형 CSS |
| 앱 이름/appId 변경이 기존 설치 업데이트를 끊음 | 배포 문제 | productName은 계획적으로 변경하고 appId는 별도 마이그레이션 결정 |
| Graph API까지 한 번에 구현해 범위가 커짐 | 일정 및 보안 리스크 | 클립보드 MVP와 직접 게시 기능을 분리 |

## 9. 수용 기준

- `OneNote로 복사` 후 OneNote 데스크톱과 웹에서 한글/영문 텍스트가 손실 없이 붙여넣어진다.
- 제목, 문단, 굵게, 기울임, 링크, 2단계 목록, 인용, 표, 인라인 코드, 코드 블록이 합의된 지원 매트릭스대로 표현된다.
- 지원하지 않는 서식도 내용 자체는 사라지지 않고 읽을 수 있는 fallback으로 남는다.
- 위험한 URL과 HTML 속성이 클립보드 HTML에 포함되지 않는다.
- 해결되지 않은 내부 이미지 참조와 Base64 문자열이 일반 텍스트에 노출되지 않는다.
- 대상별 변환 호출 순서가 결과에 영향을 주지 않는다.
- 기존 Notion 복사 결과와 PDF 출력에 회귀가 없다.
- `npm test`와 `npm run build`가 통과한다.
- README에 OneNote 지원 범위와 알려진 제한이 명시되어 있다.

## 10. 후속 확장: Microsoft Graph 직접 게시

클립보드 MVP가 안정화된 뒤 별도 기능으로 진행한다.

1. Microsoft Entra 앱 등록과 Authorization Code + PKCE 로그인
2. 최소 권한 `Notes.Create` 우선 적용
3. 노트북/섹션 선택 UI 및 로그인 상태 관리
4. OneNote용 well-formed XHTML 문서 생성
5. 로컬 이미지가 있는 경우 multipart/form-data 생성
6. `POST /me/onenote/sections/{section-id}/pages` 호출
7. 401/403/429, 오프라인, 토큰 만료, 부분 실패 처리
8. OS 보안 저장소를 사용한 토큰 보호와 로그 내 민감정보 제거

Graph 단계의 별도 수용 기준은 페이지 생성 성공, 지정 섹션 반영, 이미지 업로드, 최소 권한, 토큰 폐기/로그아웃, 재시도 정책까지 포함해야 한다.

## 11. 참고 자료

- Microsoft Graph — Create OneNote pages: https://learn.microsoft.com/en-us/graph/onenote-create-page
- Microsoft Graph — Create page API: https://learn.microsoft.com/en-us/graph/api/onenote-post-pages?view=graph-rest-1.0
- Microsoft Graph — Add images, videos, and files: https://learn.microsoft.com/en-us/graph/onenote-images-files
- Microsoft Graph — Input and output HTML: https://learn.microsoft.com/en-us/graph/onenote-input-output-html

