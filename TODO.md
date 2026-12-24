# TODO

Known problems, not yet fixed.

## The hand tool warns on every render (fix waiting on a weasel release)

Weasel 1.11.0 logs `[SceneCanvas] tools prop overrides bundled "hand" tool` in development on every
render, because the app's `toolsPatch.hand` replaces the hand the `view` preset brings. The
replacement always happened; 1.11.0 is the first release whose dev warnings reach npm consumers.
Fixed on weasel `main` (2026-10-18, merge 42e56883d): replacing a preset's tool no longer warns.
Once a release carries it, bump the pins and check the console is quiet.

## A failed autosave is invisible

`src/document/useAutosave.ts:useAutosave` skips a save that throws (storage full from large embedded images,
or storage disabled) without telling anyone, and when a snapshot fails to restore it is set aside
under `lbx-editor.doc.unreadable` with no way to get it back from the UI. The editor needs a
persistent "not saved" state, with export and retry, and a way to recover or download a set-aside
snapshot. That is UI work with choices to make about where it shows. (filed 2026-11-15 from
automated review)

## A print reads the document after it has awaited the printer

`src/print/usePrintJob.ts:usePrintJob` runs the barcode preflight on click, then awaits
`printer.queryMedia()` and `registerFonts()` before `renderForPrint` reads the scene, tape, length,
and cut marks again. An edit made during those awaits prints something other than what was
checked and clicked. Freezing a job descriptor at click (document revision, media geometry, cut
marks, dither settings, and font resolution) would fix it, and would also give the code one place
to separate preparing, sending, and the printer's uncertain reply. Inferred from the source; not
reproduced against a printer. (filed 2026-11-15 from automated review)

## Printing a label is written here and in weasel

`@weasel-js/p-touch` renders a scene to printer dots, slices it at cut marks, asks for a device, and lists the tapes, as
`src/print/labelRender.ts`, `src/document/cutMarks.ts`, `src/print/sendJob.ts`, and `src/document/label.ts` do here.
`@weasel-js/dither` covers `src/print/ditherProtect.ts` and `src/print/printPreview.ts`. The algorithms match where read
(2026-12-24), but their output hasn't been compared, and a wrong dot here only shows on tape. Closes when the app prints
through the package, after a real label from each comes out the same.

## 36mm tape is offered, and the printer stops at 24mm

`TAPE_SIZES` in `src/document/label.ts` includes 36mm. obwat's PT-P710BT table ends at 24mm and answers a wider tape with
its 128-dot band, so the label prints on the middle 18mm. Read, not tried on a printer. Closes when the picker offers only
what the printer takes, with a way to still open a 36mm file.
