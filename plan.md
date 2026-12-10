# Classroom study update

Extend the existing React, Express and managed MySQL study guide. Keep the book's orange and charcoal identity, adding translucent liquid-glass surfaces, a hinged interactive book, and reduced-motion alternatives. Preserve existing chapter material and full exam drills.

- `server/classroom*` and `drizzle/` handle authenticated, class-scoped ownership. Each class creator teaches only their own class. Students join by invitation code and explicitly submit practice to a selected teacher. Do not expose drafts, private notes, private PDF files or account emails to peers.
- `client/src/study/` hosts daily, short and comprehension practice, the teacher dashboard/class notebooks, and the PDF annotation desk. Distinguish automated feedback, authored study points and teacher review. Users choose private, classroom or public visibility per insight; never share their source PDF by default.
- `client/src/components/StudyHero.tsx` and the reader support hover-driven zoom and reversible page turns, picking one of the thirteen chapters and seeing a saved note's actual guide line or PDF location in a floating orange bubble.
- Offer in-site reading, editable annotation overlays and personal annotated export for an authorized PDF. The supplied study content is not a substitute for the copyrighted text. Do not fetch or redistribute the novel.
