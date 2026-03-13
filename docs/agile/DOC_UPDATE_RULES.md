# Documentation Update Rules — InduMarket

## 1. Dual-Format Requirement

Every specification exists in two formats:
- **Markdown (.md)** — Source of truth for content, version-controlled
- **HTML (.html)** — Browsable documentation with sidebar navigation

When content changes, **both formats must be updated in the same sprint.**

---

## 2. File Naming Conventions

### Markdown Files
| Location | Pattern | Example |
|----------|---------|---------|
| Business specs | `docs/specs/[section]-[name].md` | `a1-order-lifecycle.md` |
| Agile docs | `docs/agile/*.md` | `SPRINT_ROADMAP.md` |

### HTML Files
| Location | Pattern | Example |
|----------|---------|---------|
| Section pages | `docs/site/[section]-[name].html` | `a1-part1.html` |
| Section index | `docs/site/[letter]-index.html` | `b-index.html` |
| Sprint pages | `docs/site/sprints-*.html` | `sprints-detail.html` |

### Naming Scheme
| Prefix | Section | Example |
|--------|---------|---------|
| a0 | Foundational Decisions | `a0-foundations.html` |
| a1-a5 | A — Business Logic | `a1-part1.html`, `a2-payment.html` |
| b1-b5 | B — Technical Robustness | `b1-architecture.html` |
| c1-c5 | C — Frontend & UX | `c1-order-ux.html` |
| d1-d5 | D — Operational Readiness | `d1-monitoring.html` |
| summary | Opinion & Summary | `summary.html` |
| sprints | Sprints & Agile | `sprints-index.html` |

---

## 3. HTML Structure Rules

Every HTML page must follow this template:

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>[Number]-[Code] — [Title]</title>
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="page-layout">
<div class="main-content">
<div class="breadcrumb">
  [Parent link] / [Current page title]
</div>

<!-- Content here -->

<div class="page-nav">
  <a href="[prev].html">&rarr; [Previous]</a>
  <a href="[next].html">[Next] &larr;</a>
</div>

</div><!-- /main-content -->
</div><!-- /page-layout -->
<script src="sidebar.js"></script>
</body>
</html>
```

### CSS Classes
| Class | Usage |
|-------|-------|
| `.card` | Scope/overview sections (no decision status) |
| `.decided` | Approved sections (with `decided-tag` span) |
| `.highlight` | Critical/important labels |
| `.note` | Supplementary notes |
| `<blockquote>` | Cross-references and contracts |

### Section ID Convention
| Section | ID Pattern | Example |
|---------|-----------|---------|
| A1.3 | `a13` | `id="a13"` |
| B2.1 | `b21` | `id="b21"` |
| Sprint 0 | `s0` | `id="s0"` |

---

## 4. Sidebar Update Rules

File: `business/analysis_ar/sidebar.js`

### When to update sidebar:
- New HTML page created
- Page renamed or removed
- New section added to existing page (if it warrants sidebar entry)

### Sidebar structure:
- Top-level: `<details>` with section name (A, B, C, D, Sprints)
- Sub-level: `<details>` with subsection name (A1, B2, Sprint 0)
- Leaf: `<a>` with direct link including anchor

### Link format:
```javascript
'<a href="page.html#anchor">Label</a>'
```

### Arabic text in sidebar:
- Use Unicode escapes for Arabic characters
- Example: `\u0627\u0644\u0641\u0647\u0631\u0633` = index

---

## 5. Cross-Reference Rules

### Internal references:
- Always use relative paths: `0002-01.html#a13`
- Format: `(A1.3)` or `(see A1.3)` in text
- HTML: `<a href="0002-01.html#a13">A1.3</a>`

### Spec-to-Sprint references:
- In sprint docs: reference spec IDs (`A1.3`, `B5.2`)
- In spec docs: reference sprint if implementation changed the spec

### Settings references:
- Always use format `S[number]` (e.g., `S11`, `S33`)
- Link to the settings summary in A1.14

---

## 6. Change Log Rules

### When updating a spec:
1. Make the content change in .md
2. Make the matching change in .html
3. Add a note at the bottom of the section if the change was material:
   ```
   > Updated in Sprint [N]: [brief description of change]
   ```

### When creating new docs:
1. Create .md file in appropriate directory
2. Create .html file in `analysis_ar/`
3. Update sidebar.js
4. Add page-nav links (previous/next)
5. Update the section index page if applicable

---

## 7. Verification Steps

After any documentation update, verify:
- [ ] HTML pages have balanced `<div>` open/close tags
- [ ] sidebar.js has no JavaScript syntax errors (`node -c sidebar.js`)
- [ ] All sidebar links point to existing files
- [ ] All page-nav links point to existing files
- [ ] All anchor IDs exist in target pages
- [ ] New pages follow the standard HTML template
