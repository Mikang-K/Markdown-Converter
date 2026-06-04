# Design: Notion 스타일 Markdown PDF 내보내기

**Feature**: `markdown-to-pdf`  
**Date**: 2026-06-04  
**Phase**: Design

---

## 1. 구조

기존 Renderer 미리보기 DOM과 CSS를 PDF 출력 원본으로 재사용한다. Renderer는 저장할 기본 파일명만 전달하며, Main Process가 저장 대화상자, PDF 생성, 파일 쓰기를 수행한다.

```text
PdfButton
  -> window.api.exportPdf(suggestedName)
  -> ipcRenderer.invoke('pdf:export', { suggestedName })
  -> ipcMain handler
  -> exportPdf({ webContents: event.sender, ... })
  -> dialog.showSaveDialog()
  -> event.sender.printToPDF()
  -> fs.writeFile()
```

## 2. Main Process

### `src/main/pdfExporter.js`

책임:

- 제안 파일명을 안전한 `.pdf` 파일명으로 정규화
- PDF 전용 저장 대화상자 호출
- 호출 Renderer의 `webContents.printToPDF()` 실행
- 생성된 Buffer를 선택 경로에 기록
- `saved`, `canceled`, `failed` 결과 반환

PDF 옵션:

```javascript
{
  pageSize: 'A4',
  landscape: false,
  printBackground: true,
  displayHeaderFooter: false,
  preferCSSPageSize: true,
}
```

파일명 규칙:

- `.md`, `.markdown`, `.pdf` 확장자를 제거하고 `.pdf`를 붙인다.
- 경로 구분자와 Windows 금지 문자를 제거한다.
- Windows 예약 장치명은 `markdown-document.pdf`로 대체한다.
- 실제 저장 경로는 저장 대화상자 결과만 사용한다.

### `src/main/ipc.js`

`pdf:export` 요청의 `suggestedName`은 문자열인지 확인하고 최대 256자로 제한한다. PDF 생성 대상은 `event.sender`로 고정한다. 같은 Renderer에서 동시에 요청하면 후속 요청을 실패 처리한다.

## 3. Preload

Renderer에는 다음 API만 노출한다.

```javascript
window.api.exportPdf(suggestedName)
```

저장 경로, 파일 시스템 API, `ipcRenderer` 자체는 노출하지 않는다.

## 4. Renderer

### `PdfButton`

상태:

| 상태 | 동작 |
| --- | --- |
| `idle` | PDF 저장 가능 |
| `exporting` | 버튼 비활성화, 중복 요청 차단 |
| `success` | 저장된 파일명 표시 |
| `error` | 일반 실패 메시지 표시 |

저장 대화상자 취소는 오류로 표시하지 않고 즉시 `idle`로 복귀한다.

### 기본 파일명 추적

- 파일 열기 또는 드롭: 원본 파일명을 Main Process에 제안
- 직접 입력: `markdown-document.pdf` 제안
- 최종 정규화는 Main Process에서 수행

## 5. 인쇄 CSS

`@media print`에서 파일 바, 원본 입력 영역, 구분선, 액션 바, 패널 헤더를 숨긴다. 화면용 높이와 스크롤 제약을 해제하고 `.preview-content`만 출력한다.

페이지 처리:

- A4 세로, CSS 페이지 여백 사용
- 제목 뒤 페이지 나눔 방지
- 코드 블록 줄바꿈
- 표 고정 레이아웃과 셀 줄바꿈
- 코드 배경과 표 테두리 보존

## 6. 오류 처리

| 상황 | 결과 |
| --- | --- |
| 저장 대화상자 취소 | `{ status: 'canceled' }` |
| Renderer 종료 또는 파괴 | `{ status: 'failed' }` |
| PDF 생성 실패 | 로그 기록 후 `{ status: 'failed' }` |
| 파일 쓰기 실패 | 로그 기록 후 `{ status: 'failed' }` |
| 저장 성공 | `{ status: 'saved', filename }` |

## 7. 테스트

`tests/main/pdfExporter.test.js`에서 파일명 정규화, 저장 취소, A4 출력 옵션, 생성 실패, 쓰기 실패, 파괴된 Renderer를 검증한다. 기존 Markdown 변환 테스트는 변경 없이 유지한다.
