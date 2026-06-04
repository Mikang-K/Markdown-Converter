# Analysis: Notion 스타일 Markdown PDF 내보내기

**Feature**: `markdown-to-pdf`  
**Date**: 2026-06-04  
**Phase**: Check

---

## 1. 구현 결과

| 영역 | 결과 |
| --- | --- |
| Main Process PDF 생성 | 완료 |
| `pdf:export` IPC 및 동시 요청 차단 | 완료 |
| Preload 최소 API 노출 | 완료 |
| PDF 저장 버튼 및 상태 피드백 | 완료 |
| 파일 입력 / 직접 입력 기본 파일명 | 완료 |
| A4 인쇄 전용 CSS | 완료 |
| 자동 테스트 | 완료 |
| 프로덕션 빌드 | 완료 |
| Electron 실제 PDF Buffer 생성 | 완료 |
| 생성된 PDF 시각 검증 | 미실행 |

## 2. 변경 파일

- `src/main/pdfExporter.js`
- `src/main/ipc.js`
- `src/preload/index.js`
- `src/renderer/src/components/PdfButton.js`
- `src/renderer/src/components/CopyButton.js`
- `src/renderer/src/main.js`
- `src/renderer/src/styles/main.css`
- `tests/main/pdfExporter.test.js`

## 3. 수용 기준 점검

| 기준 | 상태 | 근거 |
| --- | --- | --- |
| 직접 입력 Markdown PDF 저장 경로 제공 | 충족 | 직접 입력 기본 이름과 PDF 버튼 연결 |
| 파일 원본명 기반 PDF 저장 | 충족 | 파일명을 제안하고 Main에서 `.pdf` 정규화 |
| 앱 UI 제외, 미리보기만 출력 | 충족 | `@media print`에서 비출력 UI 숨김 |
| A4 세로 및 배경색 출력 | 충족 | `printToPDF()` 옵션과 `@page` 설정 |
| 빈 문서 PDF 버튼 비활성화 | 충족 | 변환 HTML 존재 여부로 버튼 제어 |
| 저장 취소를 오류로 표시하지 않음 | 충족 | `canceled` 상태 즉시 `idle` 복귀 |
| 생성 및 쓰기 실패 표시 | 충족 | Main `failed` 반환, Renderer 오류 상태 |
| Renderer 임의 저장 경로 차단 | 충족 | Renderer는 제안 파일명만 전달 |
| 기존 및 신규 자동 테스트 통과 | 충족 | 29개 테스트 통과 |
| 프로덕션 빌드 성공 | 충족 | `npm run build` 성공 |
| 실제 Electron PDF 생성 | 충족 | 숨김 BrowserWindow에서 41,489바이트 PDF 생성 및 `%PDF` 헤더 확인 |
| 실제 PDF 레이아웃 확인 | 미확인 | GUI 저장 및 결과 PDF 시각 검증 필요 |

## 4. 자동 검증

```text
npm test
Test Files: 2 passed
Tests: 29 passed

npm run build
electron-vite build: success

Electron PDF smoke
PDF header: %PDF
PDF bytes: 41,489
```

신규 테스트 8개:

- Markdown 확장자 기반 PDF 파일명
- 경로 및 Windows 금지 문자 제거
- 빈 이름 및 Windows 예약 장치명 처리
- 저장 취소 시 PDF 생성 미호출
- A4, 배경색 포함 PDF 옵션
- PDF 생성 실패
- 파일 쓰기 실패
- 파괴된 Renderer 처리

## 5. 잔여 위험

- 실제 PDF의 페이지 나눔, 한글 폰트, 긴 코드와 넓은 표는 GUI에서 시각 검증이 필요하다.
- 기존 변환기는 원시 HTML을 허용하므로 신뢰할 수 없는 Markdown 입력에 대한 별도 보안 강화가 필요하다.
- 외부 이미지는 MVP 범위에서 포함을 보장하지 않는다.
