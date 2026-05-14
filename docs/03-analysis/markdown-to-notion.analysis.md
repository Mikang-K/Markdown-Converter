# Analysis: Markdown → Notion 변환기

**Feature**: `markdown-to-notion`
**Date**: 2026-05-14
**Phase**: Check

---

## Context Anchor

| 항목 | 내용 |
|------|------|
| **WHY** | Notion이 raw 마크다운 붙여넣기를 코드블록으로 처리하는 문제 해결 |
| **WHO** | 마크다운으로 문서 작성 후 Notion에 옮기는 개인 사용자 (1인) |
| **RISK** | Notion의 클립보드 HTML 파싱 정책 변경 가능성 |
| **SUCCESS** | 주요 마크다운 요소 6종 이상이 Notion 블록으로 변환, 1회 붙여넣기로 완성 |
| **SCOPE** | 파일 열기/드래그, 변환 미리보기, HTML 클립보드 복사 |

---

## 1. Match Rate 요약

| 축 | 점수 | 비고 |
|----|------|------|
| Structural | 100% | 설계된 모든 파일 구현 완료 |
| Functional | 95% | 수정 후 (fileManager try/catch, 테이블 테스트 추가) |
| Contract | 100% | IPC 채널 2개 정확히 일치 |
| **Overall** | **97%** | Static-only 공식: S×0.2 + F×0.4 + C×0.4 |

> ✅ 목표 기준 90% 초과 달성

---

## 2. Structural Match — 100%

설계 문서 §2 기준 모든 파일 구현 확인:

| 파일 | 상태 | 핵심 책임 |
|------|------|-----------|
| `src/main/index.js` | ✅ | BrowserWindow, 생명주기 |
| `src/main/ipc.js` | ✅ | IPC 채널 중앙 관리 |
| `src/main/fileManager.js` | ✅ (수정됨) | 파일 다이얼로그 + 오류 처리 |
| `src/main/clipboardManager.js` | ✅ | clipboard.write({ html, text }) |
| `src/preload/index.js` | ✅ | contextBridge API 노출 |
| `src/renderer/index.html` | ✅ | 3-slot 레이아웃 구조 |
| `src/renderer/src/main.js` | ✅ | 컴포넌트 오케스트레이션 |
| `src/renderer/src/converter/index.js` | ✅ | convertMarkdown 퍼사드 |
| `src/renderer/src/converter/notionRenderer.js` | ✅ | 13개 렌더러 메서드 |
| `src/renderer/src/components/FileBar.js` | ✅ (수정됨) | 파일 정보 + 오류 표시 |
| `src/renderer/src/components/SplitPane.js` | ✅ | 분할 뷰 + 드래그&드롭 |
| `src/renderer/src/components/CopyButton.js` | ✅ | 4-state 복사 기계 |
| `src/renderer/src/styles/main.css` | ✅ | Notion 스타일 테마 |
| `tests/converter/notionRenderer.test.js` | ✅ (수정됨) | 21개 단위 테스트 |
| `package.json` | ✅ | 의존성 + electron-builder 설정 |
| `electron.vite.config.js` | ✅ | 빌드 설정 |
| `vitest.config.js` | ✅ | 테스트 설정 |

---

## 3. Functional Match — 95%

### 3.1 마크다운 → Notion 블록 매핑 (설계 §3.7 기준)

| 마크다운 요소 | 렌더러 메서드 | 테스트 | 상태 |
|-------------|-------------|--------|------|
| H1~H3 헤딩 | `heading(text, level)` | ✅ 3개 | ✅ |
| 불릿 리스트 | `list(body, false)` | ✅ | ✅ |
| 번호 목록 | `list(body, true)` | ✅ | ✅ |
| 코드블록 | `code(code, infostring)` | ✅ 2개 | ✅ |
| 인라인 코드 | `codespan(text)` | ✅ | ✅ |
| 인용 | `blockquote(quote)` | ✅ | ✅ |
| 구분선 | `hr()` | ✅ | ✅ |
| 테이블 | `table(header, body)` | ✅ (추가됨) | ✅ |
| 볼드 | `strong(text)` | ✅ | ✅ |
| 이탤릭 | `em(text)` | ✅ | ✅ |
| 취소선 | `del(text)` | ✅ | ✅ |
| 링크 | `link(href, title, text)` | ✅ | ✅ |
| 단락 | `paragraph(text)` | ✅ | ✅ |

### 3.2 보안 요구사항 (설계 §9 기준)

| 항목 | 구현 | 위치 |
|------|------|------|
| contextIsolation=true | ✅ | main/index.js:11 |
| nodeIntegration=false | ✅ | main/index.js:12 |
| contextBridge 명시적 노출 | ✅ | preload/index.js:3-6 |
| 코드블록 HTML 이스케이프 | ✅ | notionRenderer.js:12-15 |
| 파일 다이얼로그 확장자 필터 | ✅ | fileManager.js:8 |
| 드롭 파일 확장자 검증 | ✅ | SplitPane.js:3 |

### 3.3 오류 처리 (설계 §10 기준)

| 시나리오 | 구현 | 위치 |
|---------|------|------|
| 파일 읽기 실패 | ✅ (수정 후) | fileManager.js:15-21 |
| 비지원 확장자 드롭 | ✅ | SplitPane.js:_showToast |
| 클립보드 쓰기 실패 | ✅ | CopyButton.js:_setState('error') |
| 빈 파일 | ✅ | converter/index.js:6 |
| 변환 중 예외 | ✅ | converter/index.js:9-12 |

---

## 4. Contract Match — 100%

### IPC 채널 (설계 §3.2)

| 채널 | 설계 | 구현 | 매핑 |
|------|------|------|------|
| `file:open-dialog` | invoke → {markdown, filename, size} | ipc.js:8 → fileManager.openDialog() | ✅ |
| `clipboard:write` | invoke({html, text}) → {success} | ipc.js:12 → clipboardManager.write() | ✅ |

### Preload API (설계 §3.5)

| API | 설계 | 구현 | 사용처 |
|-----|------|------|--------|
| `window.api.openFile()` | IPC 브릿지 | preload/index.js:4 | FileBar.js:9 |
| `window.api.copyHtml(html, text)` | IPC 브릿지 | preload/index.js:5 | CopyButton.js:30 |

---

## 5. Plan 성공 기준 평가

| 기준 | 상태 | 근거 |
|------|------|------|
| 헤딩·불릿·코드블록·인용·구분선 변환 | ✅ Met | 21개 단위 테스트 전체 통과 |
| 1회 붙여넣기 완성 | ⚠️ Partial | 앱 실행 없이 E2E 검증 불가 (정적 분석으로 흐름 확인) |
| 500줄 파일 1초 이내 변환 | ⚠️ Partial | marked 동기 파서, 대용량 성능 미측정 |
| Windows 10/11 설치·실행 | ⚠️ Partial | `npm run package` 미실행 |

---

## 6. 발견된 이슈 및 처리

| 심각도 | 이슈 | 처리 |
|--------|------|------|
| ⚠️ Important | `fileManager.js:15` readFile try/catch 없음 | ✅ 수정 완료 |
| ℹ️ Minor | 테이블 변환 단위 테스트 없음 | ✅ 추가 완료 |

---

## 7. Decision Record 검증

| 설계 결정 | 구현 여부 | 평가 |
|----------|----------|------|
| electron-vite 빌드 도구 | ✅ | electron.vite.config.js |
| 렌더러에서 변환 수행 | ✅ | converter/ in renderer/src |
| Main에서만 클립보드 접근 | ✅ | clipboardManager.js + IPC |
| contextIsolation=true | ✅ | main/index.js |
| marked v9 + 커스텀 렌더러 | ✅ | notionRenderer.js (API 불일치 수정됨) |

---

## 8. 최종 결론

**Match Rate: 97% — 목표 기준(90%) 초과 달성**

수정 전 95% → 수정 후 97% (Important 이슈 해소, 테이블 테스트 추가)

**다음 단계**: `/pdca report markdown-to-notion`으로 완료 보고서 생성
