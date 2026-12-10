# QuickKart — Documentation & Presentation Directory

## Presentation
- [QuickKart.pptx](./QuickKart.pptx) — Final project presentation deck (includes Future Scope & architecture).

## Team Contribution & Ownership Matrix
- [TEAM_CONTRIBUTION.md](./TEAM_CONTRIBUTION.md) — Complete 4-member ownership breakdown across every frontend page, component, backend module, database model, and Jest test suite (`Hardik`, `Harprabh Singh`, `Hridayjit Singh Nanda`, `Harshvardhan`).

## Engineering Documentation
- [Architecture Specification](../architecture(1)%20(1).md)
- [Product Requirements Document (PRD)](../prd(1).md)
- `../docs/api/` · `../docs/architecture/` · `../docs/database/`

## Running Jest Tests
From `quickKart/` root or `quickKart/backend/`:
```bash
npm run test:unit
# Or run the Admin Users & AI Jest suites directly inside backend/:
cd backend && npx jest tests/unit/adminUsers.service.test.js tests/unit/ai.service.test.js
```
