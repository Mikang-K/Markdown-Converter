# Design: Markdown → Notion 변환기

**Feature**: `markdown-to-notion`
**Date**: 2026-05-14
**Phase**: Design
**Architecture**: Option B — 완전 계층 분리

---

## Context Anchor

| 항목 | 내용 |
|------|------|
| **WHY** | Notion이 raw 마크다운 붙여넣기를 코드블록으로 처리하는 문제 해결 |
| **WHO** | 마크다운으로 문서 작성 후 Notion에 옮기는 개인 사용자 (1인) |
| **RISK** | Notion의 클립보드 HTML 파싱 정책은 비공개 → 향후 업데이트로 동작 변경 가능 |
| **SUCCESS** | 주요 마크다운 요소 6종 이상이 올바른 Notion 블록으로 변환되고 1회 붙여넣기로 완성됨 |
| **SCOPE** | 파일 열기/드래그, 변환 미리보기, HTML 클립보드 복사 (Notion API 연동 제외) |

---

## 1. 아키텍처 개요

### 1.1 선택 근거 (Option B)
완전 계층 분리를 선택한 이유:
- 변환 로직(converter/)을 독립 모듈로 분리해 단위 테스트 가능
- 컴포넌트 분리로 UI 수정 시 비즈니스 로직 영향 없음
- electron-vite를 통한 HMR(Hot Module Replacement)로 개발 생산성 향상
- IPC 채널을 `ipc.js`에 집중 관리해 보안 감사 용이

### 1.2 Electron 프로세스 역할 분담

```
┌─────────────────────────────────────────────────────────────┐
│  Main Process (Node.js)                                      │
│  - BrowserWindow 생성 및 생명주기 관리                        │
│  - IPC 핸들러 등록 (file:open-dialog, clipboard:write)        │
│  - 파일 시스템 접근 (fs.readFile)                            │
│  - Electron clipboard API 호출                               │
├──────────────────────┬──────────────────────────────────────┤
│  Preload (contextBridge)  │  contextIsolation = true        │
│  - window.api.openFile()  │  Renderer → Main 브릿지          │
│  - window.api.copyHtml()  │                                  │
├──────────────────────┴──────────────────────────────────────┤
│  Renderer Process (Chromium)                                 │
│  - 마크다운 → HTML 변환 (marked + 커스텀 렌더러)              │
│  - 좌우 분할 미리보기 UI                                     │
│  - 파일 드래그 & 드롭 처리 (FileReader API)                  │
│  - 복사 버튼 상호작용                                        │
└─────────────────────────────────────────────────────────────┘
```

**핵심 결정**: 마크다운 변환은 렌더러에서 수행 (즉시 미리보기, IPC 왕복 없음). 클립보드 쓰기만 Main으로 IPC.

---

## 2. 파일 구조

```
markdown-to-notion/
├── package.json
├── electron.vite.config.js        # electron-vite 빌드 설정
├── src/
│   ├── main/
│   │   ├── index.js               # BrowserWindow, app 생명주기
│   │   ├── ipc.js                 # IPC 채널 등록 (모든 핸들러 집중 관리)
│   │   ├── fileManager.js         # 파일 다이얼로그 + fs.readFile
│   │   └── clipboardManager.js    # clipboard.write({ html, text })
│   ├── preload/
│   │   └── index.js               # contextBridge API 노출
│   └── renderer/
│       ├── index.html             # HTML 진입점
│       └── src/
│           ├── main.js            # 렌더러 진입점 (컴포넌트 마운트)
│           ├── converter/
│           │   ├── index.js       # Converter 퍼사드 (공개 API)
│           │   └── notionRenderer.js  # marked 커스텀 렌더러
│           ├── components/
│           │   ├── FileBar.js     # 파일 정보 바 + 열기 버튼
│           │   ├── SplitPane.js   # 좌우 분할 뷰 + 드래그 & 드롭
│           │   └── CopyButton.js  # 복사 버튼 + 토스트 피드백
│           └── styles/
│               └── main.css       # 전체 스타일 (Notion 유사 테마)
├── tests/
│   └── converter/
│       └── notionRenderer.test.js # 변환 로직 단위 테스트
└── dist/                          # electron-builder 출력
```

---

## 3. 모듈 상세 설계

### 3.1 `src/main/index.js` — Main Process 진입점

**책임**: BrowserWindow 생성, 앱 생명주기 관리

```javascript
// 핵심 구조
app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,  // 보안 필수
    }
  });
  registerIpcHandlers(win);  // ipc.js로 위임
});
```

### 3.2 `src/main/ipc.js` — IPC 채널 등록

**책임**: 모든 IPC 핸들러를 한 곳에서 등록. 보안 감사 시 단일 지점.

| IPC 채널 | 방향 | 설명 |
|----------|------|------|
| `file:open-dialog` | Renderer → Main → Renderer | 파일 다이얼로그 열기, 파일 읽기, 내용 반환 |
| `clipboard:write` | Renderer → Main | HTML + plaintext를 클립보드에 씀 |

```javascript
export function registerIpcHandlers(win) {
  ipcMain.handle('file:open-dialog', async () => {
    return fileManager.openDialog();
  });

  ipcMain.handle('clipboard:write', async (event, { html, text }) => {
    return clipboardManager.write(html, text);
  });
}
```

### 3.3 `src/main/fileManager.js` — 파일 관리

**책임**: 파일 다이얼로그 표시, 파일 읽기

```javascript
// 반환 타입: { markdown: string, filename: string, size: number } | null
export async function openDialog() {
  const result = await dialog.showOpenDialog({
    filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }],
    properties: ['openFile']
  });
  if (result.canceled) return null;
  const filePath = result.filePaths[0];
  const content = await fs.readFile(filePath, 'utf-8');
  return {
    markdown: content,
    filename: path.basename(filePath),
    size: Buffer.byteLength(content, 'utf-8')
  };
}
```

### 3.4 `src/main/clipboardManager.js` — 클립보드

**책임**: Electron clipboard API 래핑

```javascript
export function write(html, text) {
  clipboard.write({ html, text });
  return { success: true };
}
```

**핵심**: `clipboard.write({ html })` 호출 시 `text/html` MIME 타입으로 기록됨. Notion이 이를 우선 파싱하여 블록 구조로 변환.

### 3.5 `src/preload/index.js` — contextBridge

**책임**: 렌더러에 안전한 API 노출. Node.js 직접 접근 차단.

```javascript
contextBridge.exposeInMainWorld('api', {
  openFile: () => ipcRenderer.invoke('file:open-dialog'),
  copyHtml: (html, text) => ipcRenderer.invoke('clipboard:write', { html, text }),
});
```

### 3.6 `src/renderer/src/converter/index.js` — Converter 퍼사드

**책임**: marked 파서 초기화 + 공개 API 제공

```javascript
import { marked } from 'marked';
import { notionRenderer } from './notionRenderer.js';

marked.use({ renderer: notionRenderer });

export function convertMarkdown(markdown) {
  return marked.parse(markdown);
}
```

### 3.7 `src/renderer/src/converter/notionRenderer.js` — Notion 렌더러

**책임**: marked의 각 토큰을 Notion 호환 HTML로 변환

| 메서드 | 입력 | 출력 HTML | Notion 블록 |
|--------|------|-----------|------------|
| `heading(text, level)` | `# 제목` | `<h1>제목</h1>` | Heading 1 |
| `list(body, ordered)` | `- 항목` | `<ul><li>항목</li></ul>` | Bulleted list |
| `listitem(text)` | `항목` | `<li>항목</li>` | List item |
| `code(code, lang)` | ` ```py ` | `<pre><code class="lang-py">` | Code block |
| `codespan(code)` | `` `inline` `` | `<code>inline</code>` | Inline code |
| `blockquote(quote)` | `> 인용` | `<blockquote>인용</blockquote>` | Quote |
| `hr()` | `---` | `<hr>` | Divider |
| `table(header, body)` | `\| 표 \|` | `<table>...</table>` | Table |
| `strong(text)` | `**굵게**` | `<strong>굵게</strong>` | Bold |
| `em(text)` | `*기울임*` | `<em>기울임</em>` | Italic |
| `del(text)` | `~~삭제~~` | `<s>삭제</s>` | Strikethrough |
| `link(href, title, text)` | `[텍스트](url)` | `<a href="url">텍스트</a>` | Link |
| `paragraph(text)` | 일반 단락 | `<p>단락</p>` | Paragraph |

```javascript
export const notionRenderer = {
  heading(text, level) {
    return `<h${level}>${text}</h${level}>\n`;
  },
  code(code, language) {
    const lang = language || '';
    const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<pre><code class="language-${lang}">${escaped}</code></pre>\n`;
  },
  blockquote(quote) {
    return `<blockquote>${quote}</blockquote>\n`;
  },
  list(body, ordered) {
    const tag = ordered ? 'ol' : 'ul';
    return `<${tag}>${body}</${tag}>\n`;
  },
  listitem(text) {
    return `<li>${text}</li>\n`;
  },
  paragraph(text) {
    return `<p>${text}</p>\n`;
  },
  hr() {
    return `<hr>\n`;
  },
};
```

---

## 4. 컴포넌트 설계

### 4.1 `FileBar.js`

**책임**: 파일 열기 버튼, 현재 파일 정보 표시

```
[파일 열기]  example.md  (2.3 KB)
```

**상태**: `{ filename: string | null, size: number | null }`
**이벤트**: `onFileLoad(markdown, filename, size)` 콜백

### 4.2 `SplitPane.js`

**책임**: 좌우 분할 뷰, 드래그 & 드롭 수신

```
┌─────────────────┬────────────────────┐
│  원본 마크다운   │  변환 미리보기      │
│  (monospace)    │  (Notion 스타일)    │
└─────────────────┴────────────────────┘
```

**드래그 & 드롭 처리**:
- `dragover` 이벤트: 기본 동작 막기 + 하이라이트
- `drop` 이벤트: `event.dataTransfer.files[0]`에서 FileReader로 읽기
- 파일 확장자 `.md`, `.markdown` 만 허용

### 4.3 `CopyButton.js`

**책임**: 복사 버튼 클릭 → IPC 호출 → 피드백 표시

```
[📋 Notion에 복사]  →  ✅ 복사됨! (2초 후 리셋)
```

**상태**: `idle | copying | success | error`
**에러 처리**: IPC 실패 시 `❌ 복사 실패` 메시지 표시

---

## 5. 데이터 흐름

### 5.1 파일 열기 다이얼로그 흐름

```
FileBar [파일 열기] 클릭
    │
    ▼
window.api.openFile()     ← preload contextBridge
    │
    ▼ (IPC: file:open-dialog)
Main: fileManager.openDialog()
    │
    ▼
dialog.showOpenDialog() → 사용자가 .md 파일 선택
    │
    ▼
fs.readFile(path, 'utf-8')
    │
    ▼
{ markdown, filename, size } 반환
    │
    ▼ (IPC 응답)
Renderer: SplitPane 업데이트
    ├─ 좌측: raw markdown 텍스트 표시
    └─ 우측: converter.convertMarkdown(markdown) → HTML → innerHTML
```

### 5.2 드래그 & 드롭 흐름

```
SplitPane에 .md 파일 드롭
    │
    ▼
drop 이벤트 → event.dataTransfer.files[0]
    │
    ▼
FileReader.readAsText(file)
    │
    ▼
onload: markdown 텍스트 획득
    │
    ▼ (IPC 없음 — 렌더러 내에서 처리)
SplitPane 업데이트 (동일)
```

### 5.3 클립보드 복사 흐름

```
CopyButton 클릭
    │
    ▼
State: 'copying'
    │
    ▼
const html = document.getElementById('preview').innerHTML
const text = document.getElementById('source').textContent
    │
    ▼
window.api.copyHtml(html, text)    ← preload
    │
    ▼ (IPC: clipboard:write)
Main: clipboardManager.write(html, text)
    │
    ▼
clipboard.write({ html, text })    ← Electron API
    │
    ▼
{ success: true } 반환
    │
    ▼
State: 'success' → "✅ 복사됨!" 토스트 (2초)
    │
    ▼
State: 'idle'
```

---

## 6. UI 스타일 가이드

### 6.1 레이아웃

```css
/* 전체 레이아웃 */
body { display: flex; flex-direction: column; height: 100vh; margin: 0; }

.file-bar { height: 48px; display: flex; align-items: center; padding: 0 16px; }

.split-pane {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1px;
  overflow: hidden;
}

.source-pane, .preview-pane {
  overflow-y: auto;
  padding: 16px;
}

.copy-bar { height: 64px; display: flex; justify-content: center; align-items: center; }
```

### 6.2 Notion 스타일 미리보기

```css
/* Notion 유사 타이포그래피 */
.preview-pane {
  font-family: -apple-system, 'Segoe UI', sans-serif;
  font-size: 16px;
  line-height: 1.6;
  color: #37352f;
}

.preview-pane h1 { font-size: 2em; font-weight: 700; }
.preview-pane h2 { font-size: 1.5em; font-weight: 600; }
.preview-pane h3 { font-size: 1.25em; font-weight: 600; }
.preview-pane pre { background: #f7f6f3; border-radius: 4px; padding: 12px; }
.preview-pane blockquote { border-left: 3px solid #e3e2e0; padding-left: 12px; color: #6b6b6b; }
.preview-pane code { background: #f7f6f3; padding: 2px 4px; border-radius: 3px; font-size: 0.9em; }
```

### 6.3 색상 팔레트

| 토큰 | 값 | 용도 |
|------|-----|------|
| `--text-primary` | `#37352f` | 본문 텍스트 |
| `--text-secondary` | `#6b6b6b` | 보조 정보 |
| `--bg-primary` | `#ffffff` | 배경 |
| `--bg-code` | `#f7f6f3` | 코드 배경 |
| `--border` | `#e3e2e0` | 구분선 |
| `--accent` | `#2eaadc` | 버튼, 강조 |

---

## 7. 빌드 설정

### 7.1 `package.json` 핵심 의존성

```json
{
  "dependencies": {
    "marked": "^9.0.0"
  },
  "devDependencies": {
    "electron": "^28.0.0",
    "electron-vite": "^2.0.0",
    "electron-builder": "^24.0.0",
    "vitest": "^1.0.0"
  },
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build && electron-builder",
    "test": "vitest run"
  }
}
```

### 7.2 `electron.vite.config.js`

```javascript
import { defineConfig } from 'electron-vite';

export default defineConfig({
  main: { entry: 'src/main/index.js' },
  preload: { entry: 'src/preload/index.js' },
  renderer: {}  // index.html 자동 감지
});
```

### 7.3 `electron-builder` 설정 (Windows)

```json
{
  "build": {
    "appId": "com.yourname.md-to-notion",
    "productName": "Markdown to Notion",
    "win": {
      "target": "nsis",
      "icon": "resources/icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true
    }
  }
}
```

---

## 8. 테스트 계획

### 8.1 단위 테스트 (`tests/converter/notionRenderer.test.js`)

| 테스트 케이스 | 입력 | 기대 출력 |
|-------------|------|-----------|
| H1 헤딩 변환 | `# 제목` | `<h1>제목</h1>` |
| 불릿 리스트 | `- 항목` | `<ul><li>항목</li></ul>` |
| 코드블록 (언어 포함) | ` ```python\nprint()\n``` ` | `<pre><code class="language-python">` |
| 인라인 코드 | `` `hello` `` | `<code>hello</code>` |
| 인용 블록 | `> 인용` | `<blockquote>` |
| 구분선 | `---` | `<hr>` |
| 코드 XSS 방어 | `<script>alert()</script>` | `&lt;script&gt;` |
| 빈 파일 | `` | `` (오류 없음) |

### 8.2 통합 테스트 (수동 — Notion 붙여넣기)

| 시나리오 | 검증 방법 |
|---------|-----------|
| 헤딩 H1~H3 | Notion에서 Heading 1/2/3 블록으로 표시 |
| 중첩 리스트 | 들여쓰기 유지 확인 |
| 코드블록 언어 | Notion 코드블록 언어 메타 확인 |
| 테이블 | Notion 테이블 블록으로 표시 |
| 500줄 파일 | 변환 1초 이내 완료 |
| 드래그 & 드롭 | 파일 드롭 후 즉시 변환 확인 |

---

## 9. 보안 설계

| 항목 | 설계 |
|------|------|
| `contextIsolation` | `true` — 렌더러와 Node.js 완전 분리 |
| `nodeIntegration` | `false` — 렌더러에서 Node.js API 직접 접근 금지 |
| `contextBridge` | 명시적으로 허용한 API만 노출 (`openFile`, `copyHtml`) |
| HTML 이스케이프 | 코드블록 내 `<`, `>`, `&` 이스케이프 처리 |
| 파일 필터 | 다이얼로그에서 `.md`, `.markdown` 확장자만 허용 |

---

## 10. 에러 처리

| 에러 상황 | 처리 방법 |
|----------|-----------|
| 파일 읽기 실패 | 파일 바에 "파일을 열 수 없습니다" 메시지 표시 |
| 지원하지 않는 확장자 드롭 | "마크다운 파일(.md)만 지원합니다" 토스트 |
| 클립보드 쓰기 실패 | "복사 실패" 토스트 + 에러 로그 |
| 빈 파일 | 미리보기 영역 비워두기, 복사 버튼 비활성화 |
| 변환 중 예외 | marked 오류 catch → "변환 중 오류가 발생했습니다" 표시 |

---

## 11. 구현 가이드

### 11.1 모듈 의존성 맵

```
main/index.js
    └── main/ipc.js
            ├── main/fileManager.js
            └── main/clipboardManager.js

preload/index.js
    (contextBridge: window.api)

renderer/src/main.js
    ├── converter/index.js
    │       └── converter/notionRenderer.js
    ├── components/FileBar.js
    ├── components/SplitPane.js
    └── components/CopyButton.js
```

### 11.2 구현 순서

| 단계 | 모듈 | 작업 내용 |
|------|------|-----------|
| **Module 1** | 프로젝트 초기화 | `package.json`, `electron.vite.config.js`, `electron-builder` 설정 |
| **Module 2** | Main Process 기반 | `main/index.js` (BrowserWindow), `main/ipc.js`, preload |
| **Module 3** | Converter 모듈 | `converter/notionRenderer.js`, `converter/index.js`, 단위 테스트 |
| **Module 4** | UI 컴포넌트 | `FileBar.js`, `SplitPane.js`, `CopyButton.js`, `main.css` |
| **Module 5** | IPC 연동 | `fileManager.js`, `clipboardManager.js`, 드래그 & 드롭 |
| **Module 6** | 패키징 | electron-builder NSIS 빌드, 아이콘, 인스톨러 검증 |

### 11.3 Session Guide

```
Module 1: 프로젝트 초기화 (30분)
  → package.json, vite config, 기본 창 표시 확인

Module 2: Main Process 기반 (30분)  
  → IPC 채널 등록, preload contextBridge 설정

Module 3: Converter 모듈 (1시간)
  → 15개 마크다운 요소 렌더러 구현 + 단위 테스트 통과

Module 4: UI 컴포넌트 (1시간)
  → 3개 컴포넌트 구현, Notion 스타일 CSS

Module 5: IPC 연동 (30분)
  → 파일 열기, 드래그 드롭, 클립보드 복사 연결

Module 6: 패키징 (30분)
  → Windows NSIS 인스톨러 빌드, 실제 Notion 붙여넣기 검증
```
