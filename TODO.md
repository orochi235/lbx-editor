# TODO

Known problems, not yet fixed.

## CLAUDE.md still describes the 1.11.0 app

Found reading the app at fcec91b for weasel's guide, Chapter 56 (2026-12-13). CLAUDE.md says weasel is pinned at
exactly 1.11.0 (lines ~9 and ~134); `package.json` pins 2.0.0. It calls the header labkit's `Toolbar` and the footer
the kit `StatusBar` (~175); both are ui's `Bar`, and `ZoomControl` comes from `@weasel-js/ui/components/ZoomControl`.
It says print uses "the same `drawOne` as the screen" (~160, and `printRender.ts`'s comment); print passes
`printDrawOne`, the same `drawLabelNode` without the ink remap and with black-on-white barcodes. The barcode-background
item says "hence the `^0.2.2` range" (~290); the range is `^0.3.1`. Also, `detectTapeSize`'s comment in `lbxImport.ts`
says its widths can't drift from what export uses, but export reads bil-lbx's `TAPE` and import reads `TAPE_SIZES`,
which only `tapeSize.test.ts` holds together. Closes when CLAUDE.md and those comments describe the code.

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
