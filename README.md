# Markdown to Notion Converter

Markdown 문서를 Notion에 붙여넣기 좋은 HTML로 변환하는 Electron 데스크톱 앱입니다.

왼쪽에는 원본 Markdown을 편집하고, 오른쪽에는 Notion에 가까운 형태의 미리보기를 표시합니다. 변환된 HTML은 클립보드에 `text/html`로 복사할 수 있고, 같은 미리보기 결과를 PDF로 저장할 수도 있습니다.

## 주요 기능

- Markdown 파일 열기: `.md`, `.markdown` 파일을 불러옵니다.
- 직접 편집: 왼쪽 편집창에서 Markdown을 바로 수정할 수 있습니다.
- 실시간 미리보기: 오른쪽 패널에 변환 결과를 표시합니다.
- Notion 복사: Notion에서 블록 구조로 붙여넣기 쉬운 HTML을 클립보드에 복사합니다.
- PDF 저장: 현재 미리보기 결과를 A4 PDF로 저장합니다.
- 이미지 삽입: URL 이미지, 파일 드롭, 클립보드 이미지 붙여넣기를 지원합니다.

## 지원하는 Markdown 요소

- 제목: `#`, `##`, `###`
- 문단
- 순서/비순서 목록
- 코드 블록과 인라인 코드
- 인용문
- 구분선
- 표
- 굵게, 기울임, 취소선
- 링크
- 이미지

## 이미지 처리 방식

이미지는 편집 편의성을 위해 원본 Markdown에 긴 URL이나 data URL을 직접 넣지 않습니다.

이미지를 삽입하면 원본에는 다음처럼 짧은 내부 참조만 들어갑니다.

```md
![image](mdc-image:1760000000000-1)
```

앱 내부에서는 이 참조와 실제 이미지 정보를 따로 보관합니다.

### URL 이미지

상단의 `Insert image URL` 버튼을 누르면 URL과 alt text를 입력하는 폼이 열립니다.

입력한 URL은 원본 Markdown에 직접 들어가지 않고, 내부 이미지 자산으로 등록됩니다. 원본에는 `mdc-image:*` 참조만 삽입됩니다.

### 파일 이미지

편집 영역에 이미지 파일을 드롭하거나 클립보드에서 이미지를 붙여넣으면 내부 이미지 자산으로 등록됩니다.

지원 형식:

- PNG
- JPEG
- GIF
- WebP

파일 크기 제한:

- 5 MB 이하

### 미리보기와 PDF

미리보기와 PDF 저장에서는 내부 이미지 참조를 실제 이미지 URL 또는 data URL로 해석해서 이미지를 표시합니다.

### Notion 복사

Notion 복사에서는 이미지를 의도적으로 제외합니다.

클립보드에 들어가는 `text/html`과 `text/plain` 모두에서 다음 항목을 제거합니다.

- `<img>` 태그
- 긴 data URL
- 원본 이미지 URL
- `mdc-image:*` 내부 참조

이 정책은 이미지가 포함된 큰 문서를 복사할 때 클립보드 내용이 지나치게 커져 Notion 붙여넣기가 불안정해지는 문제를 피하기 위한 것입니다.

## 사용 방법

1. 앱을 실행합니다.
2. Markdown 파일을 열거나 왼쪽 편집창에 내용을 입력합니다.
3. 필요한 경우 이미지를 삽입합니다.
4. 오른쪽 미리보기를 확인합니다.
5. Notion에 붙여넣을 내용은 `Notion으로 복사` 버튼을 사용합니다.
6. PDF가 필요하면 `PDF로 저장` 버튼을 사용합니다.

## 프로젝트 구조

```text
src/
  main/
    clipboardManager.js   # 클립보드 쓰기
    fileManager.js        # Markdown 파일 열기
    ipc.js                # IPC 핸들러 등록
    pdfExporter.js        # PDF 저장
  preload/
    index.js              # Renderer에 안전한 API 노출
  renderer/
    index.html
    src/
      main.js             # 앱 초기화와 상태 연결
      components/
        FileBar.js        # 파일 열기와 이미지 URL 삽입 UI
        SplitPane.js      # 편집창, 미리보기, 드롭/붙여넣기 처리
        CopyButton.js     # Notion 복사 버튼
        PdfButton.js      # PDF 저장 버튼
      converter/
        index.js          # Markdown 변환 진입점
        notionRenderer.js # Notion 호환 HTML 렌더러
      styles/
        main.css
tests/
  converter/
    notionRenderer.test.js
  main/
    pdfExporter.test.js
```

## 변환 흐름

```text
Markdown 입력
  -> marked 파싱
  -> Notion 호환 HTML 렌더링
  -> 미리보기 표시
  -> 클립보드 복사 또는 PDF 저장
```

Notion 복사와 미리보기/PDF는 이미지 처리 정책이 다릅니다.

```text
미리보기/PDF:
  mdc-image:* -> 실제 이미지 URL/data URL -> <img>

Notion 복사:
  이미지 토큰 -> 제거
```

## 개발 환경

필요한 런타임:

- Node.js
- npm

의존성 설치:

```bash
npm install
```

개발 실행:

```bash
npm run dev
```

테스트:

```bash
npm test
```

빌드:

```bash
npm run build
```

패키징:

```bash
npm run package
```

## 테스트 범위

현재 테스트는 다음 항목을 확인합니다.

- 제목, 목록, 코드, 인용문, 표 등 Markdown 변환
- 코드 블록 HTML 이스케이프
- 이미지 URL 렌더링
- 내부 이미지 참조 렌더링
- Notion 복사용 이미지 제거 모드
- plain text Markdown에서 이미지 문법 제거
- PDF 파일명 정규화와 저장 흐름

## 현재 제한 사항

- `mdc-image:*` 내부 참조는 앱 세션의 메모리 자산에 의존합니다.
- 앱을 종료하거나 Markdown만 별도로 저장하면 드롭/붙여넣기 이미지 데이터는 함께 보존되지 않습니다.
- Notion 복사에서는 이미지가 제외됩니다.
- 로컬 이미지까지 영구 보존하려면 문서 옆 `.assets` 폴더에 이미지를 저장하는 기능이 추가로 필요합니다.

## 보안 메모

- Renderer에는 `ipcRenderer`를 직접 노출하지 않고, preload에서 제한된 API만 제공합니다.
- 이미지 렌더링은 안전한 URL/data URL만 허용합니다.
- 위험한 이미지 프로토콜은 렌더링하지 않습니다.
