# Animation plans

Written 25 Nov 2026 by `improve-animations` from the `find-animation-opportunities` sweep. Each plan is self-contained. Hand any of them to an agent as is.

All plans are stamped at commit `ce22532` **plus the uncommitted sling-tag redesign** that was in the working tree (white tag header, sling tabs). Commit that work first; then line numbers in the plans match.

| # | Plan | Severity | Status |
| --- | --- | --- | --- |
| 001 | [Stamp only what's new on the sling tag (and stamp DRAWN)](001-stamp-only-whats-new.md) | HIGH | DONE |
| 002 | [Press feedback on buttons and choice cards](002-press-feedback.md) | LOW | TODO |
| 003 | [Guided: the next question eases in](003-guided-question-entrance.md) | MEDIUM | TODO |
| 004 | [Rule notes fade in when they appear](004-rule-note-entrance.md) | LOW | TODO |
| 005 | [History popover grows from its button](005-popover-from-trigger.md) | LOW | TODO |
| 006 | [Confirm dialog leaves the way it came](006-confirm-dialog-exit.md) | LOW | TODO |

## Order and dependencies

1. **001 first.** It fixes stamps replaying on every keystroke and on every sling-tab switch, and creates `src/client/ui/motion.ts`, the Web Animations helper that 003 and 004 use. (CSS animations restart when a hidden sling tab is shown, so the in-tag motion can't be plain CSS.)
2. **003**, then **004**: both edit `SlingEditor.tsx`; run them one after the other.
3. **002**, **005**, **006** are independent of the others. 005 and 006 both add `@keyframes ui-fade-out` to `ui.css`; whichever runs second skips adding it.

## Dropped from the sweep

- Tag strip colour transition: the tag redesign removed the coloured strip, so there is nothing to transition.
