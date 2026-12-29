# PaperFlow Roadmap

This document outlines the development roadmap for PaperFlow across four phases.

Status marks below were verified against the code on 2026-12-28; "(done, &lt;commit&gt;)" names the
commit that shipped each item.

## Phase 1: MVP (Months 1-6)

Focus: Core editing experience that's immediately better than Adobe for common tasks.

| Month | Deliverables | Milestone |
|-------|--------------|-----------|
| 1-2 | PDF.js integration, basic viewing, PWA shell, design system | Internal alpha |
| 3 | Text editing, annotations, form filling | Closed beta |
| 4 | Signatures, page management, merge/split | Open beta |
| 5 | Cloud storage integration, export formats | Beta refinement |
| 6 | Polish, performance optimization, mobile refinement | Public launch (v1.0) |

> Note: v1.0 shipped 2026-01-30 (tag `v1.0.0`). Cloud storage (Month 5) was never built; export
> formats shipped with Sprint 9 (ce931c1).

### MVP Features
- [x] ~~Project setup and architecture~~ (done, 3647f29)
- [x] ~~PDF viewing and navigation~~ (done, 3647f29)
- [x] ~~Basic annotations (highlight, underline, strikethrough, notes)~~ (done, 76b0c68)
- [x] ~~Form filling~~ (done, abdcc37)
- [x] ~~Digital signatures~~ (done, 14e977f)
- [x] ~~Page management (reorder, delete, rotate, merge, split)~~ (done, e15f285)

## Phase 2: Advanced Features (Months 7-12)

| Month | Deliverables | Milestone |
|-------|--------------|-----------|
| 7-8 | OCR implementation, form creation basics | v1.5 release |
| 9-10 | Redaction, comparison tools, batch processing | v2.0 release |
| 11-12 | Advanced form features, accessibility tools | v2.5 release |

> Note: `CHANGELOG.md` records a 2.5.0 entry (2026-02-01), but nothing from this phase was ever
> tagged or published — the only GitHub release is v1.0.0; the v1.5 and v2.0 milestones were never
> cut. Library code shipped, but no route mounts `OCRDialog`, the form designer or the
> accessibility panel (see `docs/planning/PHASE_2_DEVELOPMENT_PLAN.md`).

### Phase 2 Features
- [x] ~~OCR for scanned documents (50+ languages)~~ (done, 3136e0d; library and components — dialog is mounted nowhere)
- [x] ~~Form creation and designer~~ (done, ecbf1da; library and components — designer is mounted nowhere)
- [ ] Redaction tools — the foundation landed (276669d) and was removed in #146; the apply step stays open in `TODO.md`
- [x] ~~Document comparison (side-by-side, overlay)~~ (done, 40d8149; library only — the module panel renders a placeholder)
- [ ] Batch processing (watermarks, headers/footers, Bates numbering) — library shipped (e82fec8, ebe5abc) but the module cannot create or run a job (#143)

## Phase 3: Desktop Application (Year 2)

### Q1: Electron Foundation
- [x] ~~Electron app shell and build system~~ (done, 7c22577)
- [x] ~~Native file system integration (full access)~~ (done, 5257558)
- [x] ~~System tray integration~~ (done, 6bfc7fb)
- [x] ~~Auto-updater functionality~~ (done, 5257558)
- [x] ~~Native menus and keyboard shortcuts~~ (done, 6bfc7fb)
- [x] ~~Deep OS integration (file associations, protocol handlers)~~ (done, 5257558, ac8d5d6)

### Q2: Desktop-Specific Features
- [x] ~~Offline-first architecture~~ (done, fc735bb)
- [x] ~~Local file watching and hot reload~~ (done, fc735bb)
- [ ] Batch processing with native performance — open: the worker manager has no importer and the UI cannot run a job (#143, `TODO.md`)
- [x] ~~Print to physical printers (native dialog)~~ (done, 3ca6221)
- [x] ~~Scanner integration (TWAIN/WIA)~~ (done, 3ca6221)
- [ ] Hardware security key support (FIDO2) — open: the WebAuthn bridge was removed as dead code in #144

### Q3: Cross-Platform Polish
- [ ] Windows installer (MSI, MSIX) — partial: configuration blocks exist but only the `portable` target is active; the NSIS target is commented out
- [x] ~~macOS app bundle and notarization~~ (done, 3ca6221)
- [x] ~~Linux packages (AppImage, deb, rpm, snap)~~ (done, 3ca6221)
- [x] ~~Platform-specific UI adaptations~~ (done, 3ca6221)
- [x] ~~Touch Bar support (macOS)~~ (done, 3ca6221)
- [x] ~~Windows taskbar integration~~ (done, 3ca6221)

### Q4: Enterprise Desktop
- [x] ~~MDM/GPO deployment support~~ (done, 3ca6221)
- [x] ~~Centralized configuration~~ (done, 3ca6221)
- [x] ~~Offline license validation~~ (done, 3ca6221)
- [ ] Local network collaboration (LAN sync) — open: discovery is a skeleton and the panel only reports status; no sync exists
- [ ] On-premise update server — open: `server/update/` holds `types.ts` only
- [x] ~~Kiosk mode for shared workstations~~ (done, 3ca6221)

## Phase 4: Premium & Enterprise (Year 3)

### Q1: AI Features
- [ ] Document summarization
- [ ] Auto-fill forms from existing documents
- [ ] Smart field suggestions
- [ ] Natural language document queries
- [ ] Translation integration

### Q2: Collaboration
- [ ] Real-time collaborative editing
- [ ] Version history and rollback
- [ ] Review workflows with assignments and deadlines
- [ ] Team commenting and @mentions
- [ ] Integration with project management tools

### Q3: Enterprise
- [ ] SSO/SAML integration
- [ ] Admin console and user management
- [ ] Custom branding
- [ ] Audit trails and compliance reports

### Q4: Platform
- [ ] API/Developer platform
- [ ] Integrations marketplace
- [ ] White-label solutions

## Success Metrics

| Metric | Year 1 Target | Year 3 Target |
|--------|---------------|---------------|
| Monthly Active Users | 100,000 | 2,000,000 |
| Conversion Rate (Free to Paid) | 5% | 8% |
| Net Promoter Score (NPS) | +40 | +60 |
| App Store Rating | 4.5+ stars | 4.7+ stars |
| Desktop App Downloads | - | 100,000 |
| Enterprise Desktop Licenses | - | 500 |
| Cross-platform coverage | - | Windows, macOS, Linux |
