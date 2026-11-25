# React Aria Components for the hard controls, our own CSS for the look

The FW tool needs a few controls that are hard to make work well with a keyboard and a screen reader: the type-to-filter part picker (with "Use '30mm' (not stock)"), confirm dialogs, the History dropdown and the full-screen drawing mode. We use **React Aria Components** (Adobe, `react-aria-components`, 1.22.x at the time of writing) for the behaviour of those controls only, and style them with our own CSS and the tokens in `DESIGN.md`. Simple controls (buttons, toggle chips, fields, cards, the sling tag) stay plain React and CSS.

## Considered options

- **A full styled kit** (Material UI, Ant Design, Chakra): rejected. Each brings its own look that we would have to override to keep the C&C sling-tag design, and most of what they ship isn't needed.
- **Radix UI**: popular and unstyled, but it has no combobox, which is the control we need most.
- **Hand-rolling everything**: rejected for the picker and dialogs, where keyboard and focus handling is easy to get wrong for the older staff who will use it.

## Consequences

- React Aria is bundled into the client build, so it works on C&C's offline server (ADR 0001).
- Its `ComboBox` with custom values covers the "not stock" case directly.
- Swapping it out later means rewriting the picker, dialogs and menus, so new hard controls should use it too rather than mixing libraries.
