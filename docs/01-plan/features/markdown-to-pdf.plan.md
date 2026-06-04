# Plan: Notion 스타일 Markdown PDF 내보내기

**Feature**: `markdown-to-pdf`  
**Date**: 2026-06-04  
**Phase**: Plan  
**Target**: Electron 데스크톱 앱

---

## 1. 요약

현재 앱에서 직접 입력하거나 `.md` / `.markdown` 파일로 불러온 내용을 Notion 스타일 미리보기와 동일한 형태의 PDF로 저장하는 기능을 추가한다.

MVP는 별도 PDF 라이브러리를 추가하지 않고 Electron 28의 `webContents.printToPDF()`를 사용한다. 현재 렌더러의 미리보기 영역을 `@media print` 스타일로 인쇄 가능하게 만들고, Main Process가 저장 대화상자 표시, PDF 생성, 파일 쓰기를 담당한다.

| 항목 | 결정 |
| --- | --- |
| PDF 엔진 | Electron `webContents.printToPDF()` |
| 출력 대상 | 현재 Notion 스타일 미리보기 영역 |
| 기본 용지 | A4 세로 |
| 배경색 출력 | 포함 |
| 저장 위치 | 사용자가 저장 대화상자에서 선택 |
| 지원 입력 | 직접 입력한 Markdown, 파일로 불러온 Markdown |
| 추가 런타임 의존성 | 없음 |

---

## 2. 목표와 범위

### 2.1 목표

- 현재 미리보기와 시각적으로 일관된 PDF를 생성한다.
- 직접 입력과 파일 입력이 동일한 PDF 저장 흐름을 사용한다.
- PDF 저장 위치와 파일명은 사용자가 선택할 수 있어야 한다.
- 저장 취소, 성공, 실패 상태를 UI에서 구분해 표시한다.
- Renderer가 임의의 저장 경로나 시스템 파일 쓰기 권한을 얻지 않도록 한다.

### 2.2 MVP 포함 범위

- 하단 액션 바에 `PDF로 저장` 버튼 추가
- 내용이 없을 때 PDF 버튼 비활성화
- A4 세로, Notion 스타일, 배경색 포함 PDF 생성
- 원본 파일명을 기반으로 한 기본 PDF 파일명 제안
- 직접 입력 시 `markdown-document.pdf` 기본 파일명 사용
- 저장 대화상자 취소 처리
- PDF 생성 및 파일 쓰기 오류 피드백
- 긴 문서, 코드 블록, 표의 인쇄용 레이아웃 처리

### 2.3 MVP 제외 범위

- 용지 크기, 방향, 여백을 선택하는 설정 UI
- 머리글, 바닥글, 페이지 번호
- PDF 메타데이터 편집
- 여러 Markdown 파일 일괄 변환
- 이미지 다운로드 및 PDF 포함 보장
- Notion API 또는 실제 Notion 페이지의 PDF 내보내기
- 현재 미리보기에서 지원하지 않는 Markdown 요소의 신규 지원

---

## 3. 사용자 흐름

1. 사용자가 Markdown 텍스트를 직접 입력하거나 파일을 연다.
2. 앱이 기존 흐름대로 Markdown을 Notion 호환 HTML로 변환해 미리보기를 표시한다.
3. 변환 결과가 있으면 `PDF로 저장` 버튼이 활성화된다.
4. 사용자가 버튼을 클릭하면 앱이 PDF 저장 대화상자를 연다.
5. 사용자가 경로를 선택하면 현재 미리보기 영역만 A4 PDF로 생성해 저장한다.
6. UI에 저장 성공 또는 실패 피드백을 표시한다.
7. 사용자가 저장 대화상자를 취소하면 오류 메시지 없이 기존 화면으로 돌아간다.

### 기본 파일명 규칙

| 입력 상태 | 제안 파일명 |
| --- | --- |
| `guide.md` 파일을 불러온 상태 | `guide.pdf` |
| `guide.markdown` 파일을 불러온 상태 | `guide.pdf` |
| 직접 입력한 상태 | `markdown-document.pdf` |
| 파일명이 비어 있거나 유효하지 않은 상태 | `markdown-document.pdf` |

---

## 4. 기능 요구사항

### FR-01: PDF 저장 버튼

- 하단 액션 바에 기존 `Notion에 복사` 버튼과 함께 `PDF로 저장` 버튼을 표시한다.
- 변환된 HTML이 비어 있으면 버튼을 비활성화한다.
- PDF 생성 중 중복 클릭을 막는다.

### FR-02: 저장 대화상자

- Main Process가 PDF 전용 저장 대화상자를 표시한다.
- 파일 필터는 `.pdf`만 노출한다.
- Renderer는 저장 경로를 직접 전달하거나 지정할 수 없다.
- 사용자가 취소하면 `canceled` 상태를 반환한다.

### FR-03: PDF 생성

- IPC를 호출한 Renderer의 `webContents`를 대상으로 `printToPDF()`를 실행한다.
- `printBackground: true`를 사용해 코드 블록, 표 헤더 등의 배경색을 보존한다.
- 기본 출력은 A4 세로로 고정한다.
- 인쇄 시 파일 바, 원본 입력 영역, 구분선, 액션 바를 숨기고 미리보기 내용만 출력한다.

### FR-04: 인쇄 레이아웃

- 화면용 고정 높이와 스크롤 제한을 인쇄 모드에서 해제한다.
- 긴 코드 블록과 긴 URL이 페이지 너비 밖으로 잘리지 않도록 줄바꿈 규칙을 적용한다.
- 제목 바로 뒤에서 불필요하게 페이지가 나뉘지 않도록 한다.
- 표는 페이지 너비를 넘지 않아야 하며 셀 내용은 줄바꿈할 수 있어야 한다.
- 빈 문서에 대해서는 PDF를 생성하지 않는다.

### FR-05: 결과 피드백

- 상태를 `idle`, `exporting`, `success`, `error`로 구분한다.
- 저장 취소는 오류로 표시하지 않는다.
- 성공 시 저장된 파일명을 표시한다.
- 실패 시 사용자에게 짧은 오류 메시지를 표시하고 상세 오류는 Main Process 로그에 남긴다.

---

## 5. 기술 설계 방향

### 5.1 선택 구조

```text
Renderer
  Markdown 입력/파일 로드
    -> convertMarkdown()
    -> 현재 Notion 스타일 미리보기 갱신
    -> [PDF로 저장] 클릭
    -> window.api.exportPdf(suggestedName)

Preload
  exportPdf(suggestedName)
    -> ipcRenderer.invoke('pdf:export', { suggestedName })

Main Process
  pdf:export
    -> 호출한 event.sender 확인
    -> 안전한 기본 파일명 생성
    -> dialog.showSaveDialog()
    -> event.sender.printToPDF()
    -> fs.writeFile()
    -> 구조화된 결과 반환
```

### 5.2 이 구조를 선택한 이유

- 기존 미리보기 DOM과 CSS를 직접 사용하므로 화면과 PDF 간 스타일 차이가 작다.
- Puppeteer, jsPDF, PDFKit 등 추가 의존성이 필요 없다.
- 별도 숨김 BrowserWindow나 추가 HTML 빌드 엔트리를 관리할 필요가 없다.
- Renderer에서 HTML이나 저장 경로를 Main Process로 전달하지 않아 IPC 공격 표면이 작다.
- 현재 앱의 Main / Preload / Renderer 책임 분리 방식과 일치한다.

### 5.3 대안과 제외 이유

| 대안 | 제외 이유 |
| --- | --- |
| jsPDF / PDFKit | HTML/CSS 기반 Notion 스타일을 다시 구현해야 하며 시각적 차이가 커짐 |
| Puppeteer | Electron과 중복되는 Chromium 의존성 및 패키지 크기 증가 |
| 숨김 BrowserWindow | 별도 문서 템플릿, 스타일 동기화, 빌드 엔트리 관리가 필요함 |
| 현재 화면 전체 캡처 | 텍스트 검색, 링크, 페이지 나눔이 없는 이미지형 PDF가 됨 |

---

## 6. IPC 계약

### 요청

```javascript
window.api.exportPdf(suggestedName);
```

```json
{
  "channel": "pdf:export",
  "payload": {
    "suggestedName": "guide.pdf"
  }
}
```

### 응답

```json
{
  "status": "saved",
  "filename": "guide.pdf"
}
```

허용 상태:

- `saved`: PDF 생성 및 파일 쓰기 완료
- `canceled`: 사용자가 저장 대화상자를 취소함
- `failed`: PDF 생성 또는 파일 쓰기 실패

### 계약 제약

- `suggestedName`은 표시용 기본 파일명으로만 사용한다.
- 경로 구분자, Windows 금지 문자, 잘못된 확장자를 제거한다.
- 절대 경로나 상대 경로를 Renderer 입력에서 신뢰하지 않는다.
- 실제 저장 경로는 Main Process의 저장 대화상자 결과만 사용한다.
- `printToPDF()` 대상은 IPC를 호출한 `event.sender`로 제한한다.

---

## 7. 예상 파일 변경

| 파일 | 변경 내용 |
| --- | --- |
| `src/main/pdfExporter.js` | 저장 대화상자, 파일명 정규화, `printToPDF()`, PDF 파일 쓰기 |
| `src/main/ipc.js` | `pdf:export` IPC 핸들러 등록 |
| `src/preload/index.js` | `window.api.exportPdf()` 노출 |
| `src/renderer/src/components/PdfButton.js` | PDF 버튼 상태와 클릭 처리 |
| `src/renderer/src/components/CopyButton.js` | 하단 액션 바에서 PDF 버튼과 함께 배치할 수 있도록 래퍼 구조 조정 |
| `src/renderer/src/main.js` | 현재 문서명 추적, PDF 버튼 초기화 및 활성화 상태 동기화 |
| `src/renderer/src/styles/main.css` | PDF 버튼 스타일, `@page`, `@media print` 및 페이지 나눔 규칙 |
| `tests/main/pdfExporter.test.js` | 파일명 정규화, 취소, 성공, 생성 실패, 쓰기 실패 테스트 |
| `docs/02-design/features/markdown-to-pdf.design.md` | 구현 전 상세 설계 산출물 |
| `docs/03-analysis/markdown-to-pdf.analysis.md` | 구현 후 요구사항 충족 및 검증 결과 |

`package.json`에는 새 런타임 의존성을 추가하지 않는다.

---

## 8. 구현 단계

### Phase 1: Main Process PDF 내보내기

- `pdfExporter.js`에 PDF 저장 책임을 격리한다.
- 제안 파일명을 안전한 `.pdf` 파일명으로 정규화한다.
- 저장 대화상자를 열고 취소 결과를 처리한다.
- 호출 Renderer의 `webContents.printToPDF()`로 PDF Buffer를 생성한다.
- 생성된 Buffer를 사용자가 선택한 경로에 기록한다.
- 내부 오류는 로그로 남기고 Renderer에는 구조화된 실패 결과만 반환한다.

### Phase 2: IPC 및 Preload 연결

- `pdf:export` 채널을 `ipc.js` 한 곳에서 등록한다.
- 입력 payload 타입과 길이를 검증한다.
- `preload/index.js`에는 `exportPdf(suggestedName)`만 노출한다.
- `ipcRenderer`나 파일 시스템 API를 Renderer에 직접 노출하지 않는다.

### Phase 3: Renderer UI

- 하단 바를 복사와 PDF 저장의 공용 액션 영역으로 정리한다.
- `PdfButton`에 상태 전환과 중복 실행 방지를 구현한다.
- 파일 입력 시 확장자를 제거한 원본 파일명을 기본 PDF 이름으로 유지한다.
- 직접 입력 시 기본 이름을 `markdown-document.pdf`로 설정한다.
- 변환 HTML 존재 여부에 따라 복사와 PDF 버튼을 함께 활성화 또는 비활성화한다.

### Phase 4: 인쇄 스타일

- `@page`에서 A4와 기본 여백을 정의한다.
- `@media print`에서 앱 UI를 숨기고 미리보기 영역만 표시한다.
- 화면용 `height`, `overflow`, grid/flex 제약을 인쇄 모드에서 해제한다.
- 코드 블록, 표, 제목, 인용문의 페이지 나눔과 줄바꿈을 조정한다.
- Notion 스타일 배경색과 테두리가 PDF에 포함되는지 확인한다.

### Phase 5: 테스트와 검증

- `pdfExporter`의 순수 로직과 실패 경로를 단위 테스트한다.
- 기존 Markdown 변환 테스트 21개가 계속 통과하는지 확인한다.
- 프로덕션 빌드가 추가 설정 없이 성공하는지 확인한다.
- 실제 Electron 앱에서 PDF를 저장하고 시각적 결과를 검증한다.

---

## 9. 테스트 계획

### 9.1 자동 테스트

| 테스트 | 기대 결과 |
| --- | --- |
| `guide.md` 기본 이름 변환 | `guide.pdf` |
| `guide.markdown` 기본 이름 변환 | `guide.pdf` |
| 경로 문자가 포함된 입력 | 경로 제거 후 안전한 PDF 파일명 |
| Windows 금지 문자가 포함된 입력 | 금지 문자 제거 또는 대체 |
| 빈 파일명 | `markdown-document.pdf` |
| 저장 대화상자 취소 | `canceled`, `printToPDF()` 미호출 |
| PDF 생성 성공 | Buffer를 선택 경로에 1회 기록하고 `saved` 반환 |
| `printToPDF()` 실패 | 파일을 쓰지 않고 `failed` 반환 |
| 파일 쓰기 실패 | `failed` 반환 및 오류 로그 |
| 기존 변환 테스트 | 전체 통과 |

### 9.2 수동 통합 테스트

다음 요소를 포함한 샘플 문서를 직접 입력과 파일 열기 두 방식으로 검증한다.

- H1~H3 제목
- 일반 문단, 굵게, 기울임, 취소선, 링크
- 중첩 목록
- 인용문과 구분선
- 언어가 있는 코드 블록과 긴 코드 줄
- 넓은 표와 긴 셀 내용
- 한글과 영문 혼합 문서
- 3페이지 이상의 긴 문서

검증 항목:

- 미리보기와 PDF의 글꼴 크기, 여백, 색상, 테두리가 합리적으로 일치한다.
- 앱 UI와 원본 Markdown 영역이 PDF에 포함되지 않는다.
- 텍스트 선택과 링크 정보가 유지된다.
- 페이지 경계에서 내용이 잘리거나 겹치지 않는다.
- 저장 취소 후 오류 피드백이 나타나지 않는다.
- 같은 파일명 저장 시 운영체제의 덮어쓰기 확인 흐름이 동작한다.

### 9.3 기준선

계획 작성 시점의 저장소 기준선:

- `npm test`: 21개 테스트 통과
- `npm run build`: 성공

---

## 10. 보안 및 안정성

| 위험 | 대응 |
| --- | --- |
| Renderer가 임의 경로에 파일 쓰기 시도 | 저장 경로는 Main Process 저장 대화상자 결과만 사용 |
| 경로 탐색 또는 잘못된 기본 파일명 | `basename` 처리와 Windows 금지 문자 제거 |
| 임의 IPC 호출로 다른 창 출력 | `event.sender`를 출력 대상으로 사용 |
| 큰 문서로 인한 중복 PDF 작업 | 버튼 실행 상태 잠금 및 단일 요청 처리 |
| 오류 상세가 UI에 노출 | UI에는 일반 오류만 표시하고 상세 내용은 Main 로그에 기록 |
| 기존 Markdown HTML의 보안 문제 확대 | PDF IPC로 HTML을 전달하지 않고 현재 미리보기만 출력 |

현재 변환기가 원시 HTML을 허용하는 문제는 PDF 기능에서 새로 만들지 않지만, 별도 보안 강화 과제로 추적해야 한다.

---

## 11. 위험과 대응

| 위험 | 가능성 | 영향 | 대응 |
| --- | --- | --- | --- |
| 화면 CSS와 인쇄 CSS 차이로 레이아웃 깨짐 | 중간 | 높음 | 미리보기 DOM 재사용, 인쇄 전용 회귀 체크리스트 운영 |
| 긴 코드나 표가 페이지 밖으로 잘림 | 높음 | 중간 | print CSS 줄바꿈 및 overflow 규칙 추가 |
| Electron 버전별 `printToPDF()` 옵션 차이 | 낮음 | 중간 | 설치된 Electron 28 기준 구현 및 실제 빌드 검증 |
| 대용량 문서 PDF 생성 시 UI 대기 | 중간 | 중간 | 실행 중 상태 표시, 중복 실행 차단, 후속 성능 측정 |
| 외부 이미지가 PDF에 포함되지 않음 | 중간 | 낮음 | MVP 제외 범위로 명시하고 후속 기능으로 분리 |

---

## 12. 수용 기준

- 직접 입력한 Markdown을 PDF로 저장할 수 있다.
- `.md` 또는 `.markdown` 파일을 연 뒤 원본 파일명 기반 PDF로 저장할 수 있다.
- PDF에는 Notion 스타일 미리보기만 포함되고 앱 UI는 포함되지 않는다.
- H1~H3, 목록, 코드, 인용, 구분선, 표, 인라인 스타일이 PDF에서 읽을 수 있게 출력된다.
- A4 세로 PDF가 생성되며 코드 배경과 표 테두리가 보존된다.
- 빈 문서에서는 PDF 버튼이 비활성화된다.
- 저장 취소는 오류로 처리되지 않는다.
- 생성 실패와 파일 쓰기 실패가 사용자에게 표시된다.
- Renderer가 임의 저장 경로를 지정할 수 없다.
- 기존 21개 테스트와 신규 PDF 내보내기 테스트가 통과한다.
- `npm run build`가 성공한다.

---

## 13. 완료 조건

- 계획에 정의된 Main, Preload, Renderer 변경이 구현되어 있다.
- 신규 자동 테스트와 수동 PDF 검증 결과가 기록되어 있다.
- `docs/02-design/features/markdown-to-pdf.design.md`가 구현 계약과 일치한다.
- `docs/03-analysis/markdown-to-pdf.analysis.md`에 수용 기준별 결과가 기록되어 있다.
- 미해결 차단 이슈가 없고 최종 diff가 PDF 내보내기 범위에 한정되어 있다.
