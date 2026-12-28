# Review Map

Select the source name to switch between reviews. Hover over a symbol to see its file path and change counts. Select it to read the diff. Use the arrows below the map or drag the wooden puzzle to turn through groups of 12 files.

Select **Check** to mark a file reviewed and move to the next unchecked file. Use **Flag** to leave a reason to revisit a file. Press **Enter** to finish editing the note. Use **Undo** to restore the previous review decision and return to that file.

In the reader, **J** and **K** move between files, **V** checks or reopens, **F** toggles a flag and **Z** undoes a review decision. Press **Escape** to go back.

Select the checked count to filter the list or jump to a file. Under **Report**, select **Copy report** to copy a Markdown checklist with your flagged notes. Reviews and notes stay in memory for the current session.

## Load changes

Choose **Load diff** and paste a unified Git diff. In the browser preview you can also choose a patch file. In Quickshell, select **Local repository** and enter an absolute path to a trusted Git working tree. Select **Staged changes** to review the index against HEAD. Leave it clear to review unstaged changes to tracked files. Select **Load changes** to read a snapshot.

To carry checks, flags and notes into a new snapshot, select **Keep checks for unchanged files**. The file paths, change type and hunks must match. You can load up to 2,500 files per diff. Combined merge diffs are unsupported.

## Quickshell

Save all twelve files in one directory, including `texture.png`, and run `qs -p ./shell.qml` there. The launcher uses the Wayland bottom layer with on-demand keyboard focus. The local repository option requires Git on your PATH. The widget reads the diff using Git with external diff tools and text conversion disabled. Reviewing files leaves your repository untouched.

The customizer controls the selection color, motion speed and paper grid density.

## Credits

The examples in `samples.js` are Chaldea diffs from commits `c8f2ea3` and `0c0f056` and an excerpt from Chaldea PR #1. Copyright 2026 Chaldea contributors. See `LICENSE` for the 0BSD widget license and `LICENSE-APACHE` and `NOTICE` for the Apache-2.0 application and documentation.
