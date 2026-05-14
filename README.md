# Markdown → Notion Converter

마크다운 파일을 Notion에 바로 붙여넣기 가능한 형태로 변환하는 Electron 데스크톱 앱

---

## 문제 정의

마크다운(`.md`) 파일의 내용을 복사해서 Notion에 붙여넣으면, Notion이 전체 내용을 **코드블록 하나로 감싸버린다**. 헤딩, 불릿 리스트, 코드블록 등 문서 구조가 모두 사라지고, 다시 수작업으로 재포맷팅해야 하는 문제가 발생한다.

```
# 제목          →   (코드블록 안에)
- 항목 1             # 제목
- 항목 2             - 항목 1
```python            - 항목 2
print("hi")          ```python
```                  print("hi")
                     ```
```

### 원인

Notion은 붙여넣기 시 클립보드의 **`text/html` MIME 타입을 우선 파싱**한다. 파일 복사나 텍스트 에디터에서 복사한 내용은 `text/plain`으로만 전달되므로, Notion이 raw 텍스트를 코드블록으로 처리한다.

---

## 해결 방식

```
마크다운 파일 → 파싱(marked) → Notion 호환 HTML 생성 → 클립보드(text/html) → Notion Ctrl+V
```

마크다운을 Notion이 이해하는 HTML 구조로 변환한 뒤, Electron의 클립보드 API를 통해 `text/html` 형식으로 복사한다. Notion에서 붙여넣기하면 HTML을 읽어 적절한 Notion 블록으로 자동 변환된다.

| 마크다운 | 변환 HTML | Notion 블록 |
|---------|-----------|------------|
| `# 제목` | `<h1>` | Heading 1 |
| `- 항목` | `<ul><li>` | Bulleted list |
| ` ```code``` ` | `<pre><code>` | Code block |
| `> 인용` | `<blockquote>` | Quote |
| `---` | `<hr>` | Divider |
| `\| 표 \|` | `<table>` | Table |

---

## 기술 스택

| 구분 | 기술 | 역할 |
|------|------|------|
| **런타임** | Electron | 데스크톱 앱 프레임워크, 클립보드 HTML 쓰기 API 제공 |
| **마크다운 파서** | marked v9+ | 마크다운 AST 파싱, 커스텀 렌더러로 Notion 호환 HTML 생성 |
| **UI** | HTML / CSS / JavaScript | 좌우 분할 미리보기, 파일 드래그 & 드롭 |
| **패키징** | electron-builder | Windows NSIS 인스톨러 생성 |

---

## 아키텍처

```
┌──────────────────────────────────────────────────────┐
│                   Electron App                        │
│                                                       │
│  ┌─────────────────┐      ┌──────────────────────┐   │
│  │  Main Process   │      │  Renderer Process    │   │
│  │  (Node.js)      │      │  (Chromium)          │   │
│  │                 │      │                      │   │
│  │  - 파일 시스템   │ IPC  │  - 파일 드래그&드롭  │   │
│  │  - clipboard    │◄────►│  - 좌우 분할 미리보기 │   │
│  │    .write(html) │      │  - 복사 버튼 UI      │   │
│  │  - 파일 다이얼로그│      │                      │   │
│  └─────────────────┘      └──────────────────────┘   │
│           │                         │                 │
│           └──────────┬──────────────┘                 │
│                      ▼                                │
│           ┌─────────────────────┐                     │
│           │   Converter Module  │                     │
│           │                     │                     │
│           │  marked + Custom    │                     │
│           │  Renderer           │                     │
│           │                     │                     │
│           │  .md → HTML         │                     │
│           └─────────────────────┘                     │
└──────────────────────────────────────────────────────┘
                       │
                       ▼
              OS Clipboard (text/html)
                       │
                       ▼
               Notion → Ctrl+V → 블록 생성
```

### 주요 처리 흐름

```
1. [파일 열기] 버튼 또는 .md 파일 드래그
        │
        ▼
2. Main Process: fs.readFile() → 마크다운 문자열 로드
        │
        ▼
3. Converter: marked(markdown, { renderer }) → Notion 호환 HTML
        │
        ▼
4. Renderer Process: 좌측 원본 / 우측 변환 미리보기 렌더링
        │
        ▼
5. [Notion에 복사] 클릭
        │
        ▼
6. Main Process: clipboard.write({ html, text }) → 클립보드 복사
        │
        ▼
7. Notion 페이지에서 Ctrl+V → Notion 블록 자동 생성
```

---

## 핵심 구현

### 클립보드 HTML 복사 (Electron)

```javascript
const { clipboard } = require('electron');

clipboard.write({
  html: notionCompatibleHtml,  // text/html — Notion이 우선 파싱
  text: rawMarkdown            // text/plain — 폴백
});
```

### marked 커스텀 렌더러

```javascript
const renderer = new marked.Renderer();

renderer.heading = (text, level) =>
  `<h${level}>${text}</h${level}>`;

renderer.list = (body, ordered) =>
  ordered ? `<ol>${body}</ol>` : `<ul>${body}</ul>`;

renderer.code = (code, language) =>
  `<pre><code class="language-${language || ''}">${code}</code></pre>`;

renderer.blockquote = (quote) =>
  `<blockquote>${quote}</blockquote>`;
```

---

## 화면 구성

```
┌─────────────────────────────────────────────┐
│  Markdown → Notion Converter                 │
├─────────────────────────────────────────────┤
│  [파일 열기]   example.md  (2.3 KB)          │
├───────────────────┬─────────────────────────┤
│  원본 마크다운     │  변환 미리보기            │
│                   │                          │
│  # 제목           │  제목 (H1 스타일)         │
│  - 항목 1         │  • 항목 1                │
│  - 항목 2         │  • 항목 2                │
│  ```python        │  ┌────────────────┐      │
│  print("hello")   │  │ print("hello") │      │
│  ```              │  └────────────────┘      │
│                   │                          │
├───────────────────┴─────────────────────────┤
│           [📋 Notion에 복사]                 │
│       ✅ 클립보드에 복사되었습니다!            │
└─────────────────────────────────────────────┘
```

---

## 지원 마크다운 요소

- [x] 헤딩 (H1 ~ H3)
- [x] 불릿 리스트 / 번호 목록
- [x] 코드 블록 (언어 하이라이팅 메타 보존)
- [x] 인라인 코드
- [x] 인용 블록
- [x] 구분선
- [x] 테이블
- [x] 볼드 / 이탤릭 / 취소선
- [x] 링크
- [ ] 이미지 (v1.1 예정)
- [ ] Notion 전용 블록 Callout/Toggle (v1.1 예정)

---

## 로컬 실행

```bash
git clone https://github.com/your-username/markdown-to-notion.git
cd markdown-to-notion
npm install
npm start
```

## 빌드 (Windows)

```bash
npm run build
# dist/Markdown-to-Notion-Setup.exe 생성
```
