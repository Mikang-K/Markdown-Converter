# Plan: Markdown → Notion 변환기

**Feature**: `markdown-to-notion`
**Date**: 2026-05-14
**Phase**: Plan

---

## Executive Summary

| 관점 | 내용 |
|------|------|
| **Problem** | 마크다운 파일을 Notion에 붙여넣으면 전체 내용이 코드블록 하나로 감싸져 문서 구조가 손실됨 |
| **Solution** | 마크다운을 Notion 호환 HTML로 변환 후 클립보드에 복사하는 Electron 데스크톱 앱 |
| **UX Effect** | 파일 열기 → 변환 미리보기 → 복사 버튼 한 번 → Notion에서 Ctrl+V |
| **Core Value** | 마크다운 구조(헤딩, 불릿, 코드블록 등)를 Notion 블록으로 완벽하게 보존 |

---

## Context Anchor

| 항목 | 내용 |
|------|------|
| **WHY** | Notion이 일반 텍스트로 붙여넣기한 마크다운을 코드블록으로 처리하는 문제 해결 |
| **WHO** | 마크다운으로 문서 작성 후 Notion에 옮기는 개인 사용자 (1인) |
| **RISK** | Notion의 클립보드 HTML 파싱 정책은 비공개 → 향후 Notion 업데이트로 동작 변경 가능 |
| **SUCCESS** | 주요 마크다운 요소 6종이 올바른 Notion 블록으로 변환되고, 1회 붙여넣기로 완성됨 |
| **SCOPE** | 파일 열기/드래그, 변환 미리보기, HTML 클립보드 복사 (Notion API 연동 제외) |

---

## 1. 문제 정의

### 1.1 현재 문제
Notion에 마크다운 텍스트를 붙여넣으면 Notion이 `text/plain` 형식으로 인식하여 전체 내용을 코드블록(```...```) 하나로 감싸버린다. 이로 인해:
- 헤딩(#, ##, ###) 구조가 사라짐
- 불릿 리스트(-, *) 구조가 손실됨
- 코드 블록이 중첩되거나 손상됨
- 테이블 구조가 깨짐

### 1.2 원인 분석
Notion은 클립보드에서 데이터를 읽을 때 `text/html` MIME 타입을 우선으로 파싱한다. 파일 복사나 텍스트 에디터에서 복사한 내용은 `text/plain`으로만 전달되므로, Notion이 HTML 변환 없이 raw 텍스트를 코드블록으로 처리한다.

### 1.3 해결 방향
마크다운을 파싱하여 Notion 호환 HTML로 변환한 뒤, 클립보드에 `text/html` 형식으로 복사한다. Notion에서 붙여넣기(Ctrl+V)하면 HTML을 읽어 적절한 Notion 블록으로 변환한다.

---

## 2. 마크다운 → Notion 블록 매핑 규칙

| 마크다운 | HTML 변환 | Notion 블록 |
|---------|-----------|------------|
| `# 제목` | `<h1>` | Heading 1 |
| `## 제목` | `<h2>` | Heading 2 |
| `### 제목` | `<h3>` | Heading 3 |
| `- 항목` / `* 항목` | `<ul><li>` | Bulleted list |
| `1. 항목` | `<ol><li>` | Numbered list |
| ` ```lang\ncode\n``` ` | `<pre><code class="lang">` | Code block |
| `` `inline` `` | `<code>` | Inline code |
| `**텍스트**` | `<strong>` | Bold |
| `*텍스트*` | `<em>` | Italic |
| `~~텍스트~~` | `<s>` | Strikethrough |
| `[링크](url)` | `<a href>` | Link |
| `> 인용` | `<blockquote>` | Quote block |
| `---` | `<hr>` | Divider |
| `\| 표 \|` | `<table>` | Table |
| 일반 단락 | `<p>` | Paragraph |

---

## 3. 기능 요구사항

### 3.1 필수 기능 (MVP)

**FR-01: 파일 열기**
- 파일 열기 버튼 또는 드래그 & 드롭으로 `.md` 파일 로드
- 파일명, 파일 크기 표시

**FR-02: 마크다운 변환**
- 파일 로드 즉시 마크다운 파싱 및 HTML 변환 수행
- 변환된 결과를 미리보기 창에 렌더링 표시

**FR-03: 클립보드 복사**
- "복사" 버튼 클릭 시 변환된 HTML을 `text/html` 형식으로 클립보드에 복사
- 복사 완료 시 토스트 메시지 표시 ("복사됨!")

**FR-04: 미리보기**
- 변환 결과를 Notion 스타일로 렌더링하여 미리보기 제공
- 원본 마크다운 텍스트와 변환 결과를 좌우 또는 탭으로 비교

### 3.2 선택 기능 (v1.1 이후)

**FR-05: 드래그 & 드롭**
- 앱 창에 `.md` 파일을 드래그하여 로드

**FR-06: 다크모드**
- 시스템 다크모드 자동 감지 및 적용

---

## 4. 기술 요구사항

### 4.1 기술 스택

| 구분 | 기술 | 선택 이유 |
|------|------|-----------|
| 런타임 | **Electron** | 클립보드 HTML 쓰기 API 내장, Node.js 생태계 |
| 마크다운 파서 | **marked** (v9+) | 경량, 빠름, 커스텀 렌더러 지원 |
| UI | HTML/CSS/JS | 단순 앱, 프레임워크 불필요 |
| 빌드/패키징 | **electron-builder** | Windows NSIS 인스톨러 생성 |

### 4.2 클립보드 구현 핵심
```javascript
// Electron main process
const { clipboard } = require('electron');
clipboard.write({
  html: convertedHtml,   // text/html 형식
  text: rawMarkdown      // text/plain 폴백
});
```

Notion은 클립보드에서 `text/html`을 먼저 읽으므로 HTML 형식으로 정확히 전달된다.

### 4.3 마크다운 파서 커스텀 렌더러
```javascript
const renderer = new marked.Renderer();
// Notion 호환 HTML 생성을 위한 커스텀 렌더링
renderer.code = (code, language) => 
  `<pre><code class="language-${language}">${code}</code></pre>`;
renderer.blockquote = (quote) => `<blockquote>${quote}</blockquote>`;
// ... 기타 요소
```

---

## 5. UI/UX 설계

### 5.1 화면 구성
```
┌─────────────────────────────────────────────┐
│  Markdown → Notion Converter                 │
├─────────────────────────────────────────────┤
│  [파일 열기]   파일명: example.md (2.3 KB)   │
├───────────────────┬─────────────────────────┤
│  원본 마크다운     │  변환 미리보기            │
│                   │                          │
│  # 제목           │  (Notion 스타일 렌더링)   │
│  - 항목 1         │                          │
│  - 항목 2         │                          │
│  ```python        │                          │
│  print("hello")   │                          │
│  ```              │                          │
│                   │                          │
├───────────────────┴─────────────────────────┤
│              [📋 Notion에 복사]              │
│         ✅ 클립보드에 복사되었습니다!         │
└─────────────────────────────────────────────┘
```

### 5.2 주요 사용 흐름
1. 앱 실행
2. [파일 열기] 클릭 → `.md` 파일 선택
3. 좌측: 원본 마크다운, 우측: 변환 미리보기 표시
4. [Notion에 복사] 버튼 클릭
5. Notion 페이지에서 Ctrl+V → 블록 구조 그대로 붙여넣어짐

---

## 6. 구현 범위 (MVP)

### 6.1 포함 범위
- Electron 앱 기본 구조 (main process + renderer process)
- 마크다운 파일 읽기 (파일 다이얼로그, 드래그 & 드롭)
- marked 라이브러리를 이용한 마크다운 → HTML 변환
- Notion 호환 HTML 출력 (매핑 규칙 표 기준 15개 요소)
- Electron clipboard API를 이용한 HTML 클립보드 복사
- 좌우 분할 미리보기 UI
- 복사 완료 피드백 UI

### 6.2 제외 범위
- Notion API 연동 (클립보드 방식으로 충분)
- 마크다운 에디터 기능 (편집은 외부 에디터 사용)
- 클라우드 저장/동기화
- Notion 전용 블록 (Callout, Toggle, Database)
- 이미지 처리 (별도 v1.1 고려)

---

## 7. 리스크

| 리스크 | 가능성 | 영향 | 대응 |
|--------|--------|------|------|
| Notion의 클립보드 HTML 파싱 정책 변경 | 낮음 | 높음 | text/plain 폴백 제공, 버전별 테스트 |
| 복잡한 중첩 마크다운 파싱 실패 | 중간 | 중간 | marked 파서 의존, 엣지 케이스 테스트 케이스 작성 |
| Electron 앱 번들 크기 과다 | 낮음 | 낮음 | 필요 시 Tauri 전환 검토 |
| Windows 클립보드 HTML 인코딩 이슈 | 중간 | 중간 | UTF-8 명시 및 BOM 처리 |

---

## 8. 성공 기준

| 기준 | 측정 방법 |
|------|-----------|
| 헤딩(H1~H3), 불릿, 번호 목록, 코드블록, 인용, 구분선이 정확히 변환됨 | 각 요소 포함 테스트 파일로 Notion 붙여넣기 검증 |
| 변환 후 Notion 붙여넣기가 1회 동작으로 완성됨 | 직접 UX 테스트 |
| 500줄 마크다운 파일 변환이 1초 이내 완료 | 성능 측정 |
| Windows 10/11에서 설치 및 실행 가능 | 패키징 후 설치 테스트 |

---

## 9. 구현 순서

1. **Phase 1**: Electron 프로젝트 초기화 + 기본 창 구성
2. **Phase 2**: 파일 열기 기능 (다이얼로그 + 드래그 & 드롭)
3. **Phase 3**: marked 라이브러리 통합 + 커스텀 렌더러 구현
4. **Phase 4**: 좌우 분할 미리보기 UI 구현
5. **Phase 5**: Electron clipboard API 연동 + 복사 피드백
6. **Phase 6**: 패키징 (electron-builder, Windows NSIS 인스톨러)
