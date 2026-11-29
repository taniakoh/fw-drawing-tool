# Guided drawing UI: keeping the page calm

Researched 26 Nov 2026. Question: how do guided configurators and step-by-step wizards with a live preview keep on-screen information low for office staff with mixed computer comfort (some older)? Terms follow `CONTEXT.md` (FW, Sling, Guided drawing, Rule note, Check, Suggestion, Note, Fix).

Sources are primary only: Nielsen Norman Group (NN/g), GOV.UK Design System and Service Manual, Microsoft (Windows UX guide, WinUI), Material Design, W3C WAI. Quotes are short; the rest is paraphrase.

**Not reached:** Material Design 2 steppers page and the Material 3 progress page returned no body text, so stepper guidance comes from the archived Material 1 page. Apple HIG was not fetched (it has no wizard or stepper guidance that fits a web form). NN/g's "Customization Features Done Correctly" report PDF was not read; only its search extract was seen, so it is not cited.

## Summary: the most useful principles

1. **One thing per page (or per step).** Start with one question per step; merge steps only when testing shows staff want it. ([GOV.UK form structure](https://www.gov.uk/service-manual/design/form-structure))
2. **Two levels of disclosure at most.** Show what people need often; put the rest one clear click away. More than two levels "typically have low usability". ([NN/g progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/))
3. **Five or fewer main choices per screen; cut everything else.** ([W3C COGA 4.6.3 Avoid Too Much Content](https://www.w3.org/TR/coga-usable/#avoid-too-much-content-pattern))
4. **Show where you are.** A step indicator with done / current / to-do states and "Step 2 of 8" text helps people pick up again after a distraction. ([COGA 4.2.4](https://www.w3.org/TR/coga-usable/#make-each-step-clear-pattern), [W3C WAI multi-page forms](https://www.w3.org/WAI/tutorials/forms/multi-page/))
5. **Don't make people remember earlier answers.** Show earlier answers again, use smart defaults and let a picture do the work. ([COGA Objective 6](https://www.w3.org/TR/coga-usable/#objective-6-ensure-processes-do-not-rely-on-memory), [NN/g cognitive load](https://www.nngroup.com/articles/minimize-cognitive-load/))
6. **End with a check-answers summary with a Change link on each row**, and send people back to the summary after a change, not through every step again. ([GOV.UK check answers](https://design-system.service.gov.uk/patterns/check-answers/))
7. **Put messages next to the thing they are about**, show them only when they apply, and pair colour with an icon and words. Keep big banners for app-wide states. ([NN/g indicators, validations, notifications](https://www.nngroup.com/articles/indicators-validations-notifications/), [NN/g form errors](https://www.nngroup.com/articles/errors-forms-design-guidelines/), [WinUI InfoBar](https://learn.microsoft.com/en-us/windows/apps/design/controls/infobar))
8. **Hide only what most people don't need.** Collapsing is fine for occasional content but wrong for content most users need. ([GOV.UK details](https://design-system.service.gov.uk/components/details/), [NN/g accordions](https://www.nngroup.com/articles/accordions-complex-content/))
9. **Keep the layout stable.** Keep Back and the main button in the same place on every step, and don't let pages jump in size. ([Microsoft wizards](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards), [WinUI InfoBar](https://learn.microsoft.com/en-us/windows/apps/design/controls/infobar))
10. **For older users: big targets, readable text, plain error wording.** ([NN/g seniors](https://www.nngroup.com/articles/usability-for-senior-citizens/), [W3C WAI older users](https://www.w3.org/WAI/older-users/))

## 1. Progressive disclosure

- Definition: progressive disclosure "defers advanced or rarely used features to a secondary screen". It helps novices avoid mistakes and saves them time on features they don't need. ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/))
- Everything users need often must be shown up front. Task analysis or usage data decides what is primary. ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/))
- The way to the secondary level must be obvious and clearly labelled. ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/))
- "Designs that go beyond 2 disclosure levels typically have low usability." ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/))
- Wizards are "staged disclosure". They suit tasks whose steps have little interaction with each other, and are a problem when steps depend on each other. ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/))
- Use a collapsible section for information only some users need. Do not use it to hide information most users need. ([GOV.UK details](https://design-system.service.gov.uk/components/details/))
- If people need most of the content, show it all. Clicking open sections one at a time becomes frustrating, and hidden content is easy to miss. When you do collapse, labels must be descriptive and sections should stay open once opened. ([NN/g accordions](https://www.nngroup.com/articles/accordions-complex-content/))
- People with cognitive overload "need less content without extra options and features". ([COGA Objective 8](https://www.w3.org/TR/coga-usable/))

## 2. Cognitive load and clutter

- Cognitive load is the mental effort needed to operate the system. Three ways to cut it: remove visual clutter (redundant links, decoration), reuse familiar patterns, and offload work (show pictures, redisplay earlier input, set smart defaults). ([NN/g](https://www.nngroup.com/articles/minimize-cognitive-load/))
- "Provide users with five or less main choices on each screen and remove unnecessary content." Busy pages cause "cognitive overload, anxiety and loss of focus". ([COGA 4.6.3](https://www.w3.org/TR/coga-usable/#avoid-too-much-content-pattern))
- Keep workflows to the "minimally necessary steps". ([COGA 4.6.2](https://www.w3.org/TR/coga-usable/#make-short-critical-paths-pattern))
- Make key content stand out and keep it visible without scrolling or hovering. ([COGA 4.3.4](https://www.w3.org/TR/coga-usable/))
- Lay the page out in clear regions separated by whitespace, lines or background colour. ([COGA 4.3.3](https://www.w3.org/TR/coga-usable/))
- For forms: organise content into a clear path, set expectations up front, remove ambiguity, and give timely help. ([NN/g 4 principles](https://www.nngroup.com/articles/4-principles-reduce-cognitive-load/))
- Wizards tend to "over-communicate": text expands to fill the space, and the same words get repeated in the title, heading, body and labels. Prune text, drop Welcome and Congratulations pages, and use the users' own words, not internal jargon. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))

## 3. Wizard design

**When to use one**
- Wizards suit novices and infrequent tasks. If people repeat the task often, offer a faster route as well. ([NN/g wizards](https://www.nngroup.com/articles/wizards/))
- Wizards are heavy UI. Try lighter options first (a single page, a task pane, inline UI). If good defaults exist, cut questions. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- For office workers, wizards should be "as short as possible, with clean, simple page design, and pre-selected defaults". ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- Weak points: hard to interrupt, hard to compare across steps, less control. Let users leave and resume, and make each step self-sufficient. ([NN/g wizards](https://www.nngroup.com/articles/wizards/))

**One question per step**
- Each page holds one piece of information, one decision or one question. This keeps focus, guides people through an unfamiliar process and makes errors easier to recover from. Merge pages only when research says so (e.g. internal staff who repeat the task). ([GOV.UK form structure](https://www.gov.uk/service-manual/design/form-structure), [GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/))
- "Page integrity": everything on a page belongs together. Don't shrink the page count by cramming sub-tasks onto one page, and don't pad it with pages that need no thought. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- Every question page has a back link at the top, a heading that is the question, and a Continue button aligned left. ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/))

**Step indicators**
- Show all steps and highlight the current one, with short descriptive labels. ([NN/g wizards](https://www.nngroup.com/articles/wizards/))
- Mark completed, current and pending steps. This "helps the user continue after they lose focus". ([COGA 4.2.4](https://www.w3.org/TR/coga-usable/#make-each-step-clear-pattern))
- Say how many steps there are early; put "Step 2 of 4" in the page title and the heading. Use an ordered-list step indicator when the count is known, a progress bar when it depends on answers. Link completed steps so users can review them. ([W3C WAI multi-page forms](https://www.w3.org/WAI/tutorials/forms/multi-page/))
- If branching skips steps, don't renumber; keep "of Y" stable. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- Material: steppers fit when "a field determines a subsequent field". Editable steps let users go back; optional steps are labelled optional. On small screens use text, dots for few steps, or a progress bar. ([Material 1 steppers](https://m1.material.io/components/steppers.html))
- A navigation guide (list of steps down the side, current one bold) helps when there are many steps. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))

**Back and Next**
- "Next" and "Previous" have weak information scent; prefer descriptive labels. ([NN/g wizards](https://www.nngroup.com/articles/wizards/))
- Back is only for fixing mistakes; it must keep what the user entered. The final button names the action ("Print", "Save"), not "Finish". Avoid disabling the main button; keep it enabled and explain the problem. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- Keep page structure fixed through the sequence (don't move Back around). ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- Reuse the user's previous choices as defaults next time. ([NN/g wizards](https://www.nngroup.com/articles/wizards/))

**Review / summary step**
- Check answers gives people "a second chance to notice and correct errors" and confidence that everything was captured. Use a summary list: label, answer, Change link per row. After a change, Continue returns to the summary; if the change needs new questions, ask them first, then return. ([GOV.UK check answers](https://design-system.service.gov.uk/patterns/check-answers/))
- Microsoft: use a summary page only when input is complex, the task is risky, or the result isn't obvious. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))

**Several independent tasks**
- A task list suits long transactions with several tasks. Keep statuses few ("The more you add, the harder it is for users to remember them"): Completed in plain text, Incomplete stands out, Cannot start yet in grey and not linked. Show errors where they happen, not as a status. ([GOV.UK complete multiple tasks](https://design-system.service.gov.uk/patterns/complete-multiple-tasks/))

## 4. Form with live preview

No primary source found gives specific layout rules for a form beside a live preview. Related guidance:

- A picture offloads reading and remembering, and redisplaying earlier answers saves memory. ([NN/g cognitive load](https://www.nngroup.com/articles/minimize-cognitive-load/), [COGA Objective 6](https://www.w3.org/TR/coga-usable/))
- Show help beside the wizard rather than over it. Make each step self-sufficient. ([NN/g wizards](https://www.nngroup.com/articles/wizards/))
- Configurators are often "a long list of pull-down menus", which overwhelms novices because every option looks equally important. Start from templates and move secondary choices to a "more features" area. Plan several design iterations. ([NN/g customers as designers](https://www.nngroup.com/articles/customers-as-designers/))
- Product customisation sites averaged 66% task completion; users missed steps or misread what was needed; keep a good default for people who don't customise. ([NN/g customization](https://www.nngroup.com/articles/customization-of-uis-and-products/))
- Size the window so no step needs page scrolling; prefer stable sizes to pages that resize, since stability usually beats fitting content. ([Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- Keep key content visible without scrolling. ([COGA 4.3.4](https://www.w3.org/TR/coga-usable/))

## 5. Warnings and validation without clutter

- Three kinds: **indicators** (contextual, conditional, passive cues next to an element), **validations** (about the user's own input, explain how to fix it), **notifications** (system events). Don't use notifications for information only relevant to the current goal; a contextual indicator is better. Don't use toasts for errors. ([NN/g](https://www.nngroup.com/articles/indicators-validations-notifications/))
- Validate a field when the user leaves it, not while typing. Keep the message next to the field to save working memory. Pair red with an icon. A summary helps on long forms but never replaces the inline message. ([NN/g form errors](https://www.nngroup.com/articles/errors-forms-design-guidelines/))
- On submit with errors: an error summary at the top, "There is a problem", each item linking to its field, same wording as the inline message. ([GOV.UK error summary](https://design-system.service.gov.uk/components/error-summary/))
- Warning text is for "something important" (e.g. legal consequences), not a general callout. ([GOV.UK warning text](https://design-system.service.gov.uk/components/warning-text/))
- InfoBar is for app-wide state, not for non-essential messages or responses to one control; use something contextual for that. Severity: Error = has happened, Warning = might cause a problem, Default = information. Colour and icon must not be the only signal. Avoid bars that appear and disappear quickly, and large ones that shove the layout. ([WinUI InfoBar](https://learn.microsoft.com/en-us/windows/apps/design/controls/infobar))
- Inline messages for a specific control; dialogs only for page-wide errors after a commit. ([Microsoft wizards](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards))
- Help people avoid mistakes: ask for as little as possible, accept more than one format. People with age-related forgetfulness often give up after repeated errors. ([COGA 4.5.4](https://www.w3.org/TR/coga-usable/))

## 6. Older and less confident users

- Older users make more mistakes; error messages got lost "among a profusion of other design elements"; tiny text and tiny targets were common failures. For them "simplicity is even more important than usual". Explain errors plainly and make fixing easy. ([NN/g seniors](https://www.nngroup.com/articles/usability-for-senior-citizens/))
- Ageing brings reduced contrast sensitivity, reduced fine motor control ("difficult to... click small targets") and "reduced short-term memory, difficulty concentrating, and being easily distracted". ([W3C WAI older users](https://www.w3.org/WAI/older-users/))
- Use common, familiar designs. ([COGA 4.2.2](https://www.w3.org/TR/coga-usable/#use-a-familiar-hierarchy-and-design-pattern))

## What this means for the FW sling editor

Options only, no decisions. Each points back to a principle above.

**Overall page (FW header, sling tabs, editor)**
- A. Collapse the FW header to a one-line summary (date · D/O No. · customer · required-by) with an Edit link once filled; show the full header only when empty or editing. (Progressive disclosure, two levels max.)
- B. Treat the FW as a short task list: "FW details", "Sling 1", "Sling 2", "Check and print", each with Completed / Incomplete only. (GOV.UK task list, few statuses.)
- C. Move the four test ticks to the check-and-print step, where they are decided. (Page integrity, short critical path.)
- D. Keep the sling tab strip but drop extra badges on tabs; show at most one marker (e.g. an open Check). (Avoid too much content.)

**While answering Guided questions**
- E. One question per step (Legs → Wire or chain → Size → Top → Ends → Add-ons → Length → Quantity) with the drawing beside it. Or group short ones (Legs + Wire or chain) if testing shows staff want fewer clicks. (One thing per page; merge only on evidence.)
- F. Step indicator: "Step 3 of 8 · Size" plus a compact list of steps with done ticks; done steps clickable. Keep "of 8" stable when a step doesn't apply (skip, don't renumber). (COGA 4.2.4, WAI, Microsoft branching.)
- G. Show earlier answers as a short summary under the drawing so staff don't have to remember them. (Don't rely on memory.)
- H. Preselect the usual answer (most common size, usual Top) so most steps are a confirm. Reuse the last sling's answers as defaults for the next sling on the same FW. (Smart defaults, NN/g wizards.)
- I. Fixed positions: Back top-left, main button bottom-left, drawing in a fixed-size box so the layout never jumps. (Stability.)
- J. Descriptive button labels: "Next: Ends", and on the last step "Finish sling" rather than "Next". (Information scent, specific commit label.)
- K. Keep Add-ons as one step with "None" preselected, or hide it behind "Add a part" on the summary, since most slings may not need one. (Optional steps, two levels.)

**Finished sling page**
- L. Replace "Change answers" with a check-answers list: each answer in a row with its own Change link that jumps to that one question and returns to the summary. (GOV.UK check answers.)
- M. Show only the drawing and the answer list by default; put the materials list behind a "Materials (6 parts)" disclosure, or the reverse if staff need materials on every sling. Decide by watching staff. (Details component: don't hide what most need.)
- N. Description textarea: collapsed "Add a description" link until used, if most slings don't get one. (Same rule.)

**Rule notes (Check / Suggestion / Note)**
- O. Show each rule note next to the answer or the drawn part it is about, not as a block of cards. (Contextual indicators; working memory.)
- P. Only Checks show by default; Suggestions and Notes sit behind one line "2 suggestions, 1 note". (Five or fewer main things; warning text only for important things.)
- Q. Show a Check on the step where it arises (e.g. at Ends), then again on the summary row. (Validate where the input is.)
- R. One small counter near the finish button ("1 Check to look at") linking to the notes, like an error summary, without blocking Save or Print. (GOV.UK error summary; rule notes never block.)
- S. Keep the one-click Fix as a button inside its note with a specific label ("Use 13 mm hammerlock"). (Specific action labels.)
- T. Icon + word + colour for each kind; no toasts for Checks; no notes appearing and vanishing as the user types. (NN/g errors, WinUI.)

**For less confident staff**
- U. Bigger click targets and text in the guided panel, plain wording from the shop floor ("Top", "Ends"), no internal codes. (NN/g seniors, WAI, Microsoft wording.)
- V. Test the chosen layout with two or three office staff and iterate. (NN/g configurators: plan several iterations.)
