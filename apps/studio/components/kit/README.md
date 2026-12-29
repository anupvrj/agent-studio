# Kit

Shared parts of the redesigned Studio. Import from `@/components/kit`. See them all, in every state, at `/kit`: open it with `npm run dev`, or start a build with `STUDIO_KIT=1`. The comment above each part shows how to use it.

`onChange` always gets the new value first. Colours and sizes come from `app/tokens.css`. The API calls behind a part are only in `ModelPicker` and `useApi`.

| Part | What it is |
|---|---|
| `Button` | Primary (ink), default, ghost or danger button, 36 or 30 px; a link when it has `href` |
| `IconButton` | A square button with only an icon; `label` is required |
| `Status` | A coloured dot with words, or a pill: ok, work, turn, off, bad |
| `Beta` | A small tag after the name of something that is still being tested |
| `Tile` | A small box with a letter or an icon |
| `AppLogo` | An app's logo from `public/logos`, or its letter |
| `ModelTag` | A model's name with the account it runs on |
| `Select` | One choice from a list |
| `ModelPicker` | The model menu, grouped by connection, with search, In plan / Paid and reasons |
| `Switch`, `Checkbox`, `Radio` | On or off, tick, one of a few |
| `Input`, `Textarea`, `Search` | Text, longer text, search with a clear button |
| `Field` | Label, hint and error around one control |
| `Tabs` | Underlined tabs, as buttons or as links |
| `Chips` | Grey labels, removable files, or round filters |
| `Table` | A table that turns into cards on a phone and shows 100 rows at a time |
| `Page`, `PageHead` | The page area; its title, line and buttons |
| `Card`, `Row` | A bordered box; a line inside it with a title and a control |
| `Note` | A tinted message with an optional button |
| `Drawer`, `Dialog`, `Confirm` | Side panel, window, question; focus stays inside and comes back |
| `Menu` | A "…" button with a list of actions |
| `useToast` | A short message in the corner, with an optional action |
| `Skeleton`, `Empty`, `ErrorState` | Loading, nothing yet, did not load |
| `Steps` | The six steps of a project in one row, also in a narrow panel |
| `ProgressSegments` | The short progress bar in a list |
| `VersionMenu` | Pick an earlier version |
| `Chat` | The chat of a step: `above` holds the one question that waits, `ideas` are first messages for an empty chat, `tools` sit in the bar of the box |
| `useVoice`, `ACCEPT_FILES` | Voice typing, and the file types the Studio reads, for other text boxes |
| `useApi`, `refreshApi` | Load a URL once and share it; reload everything under a prefix |
| `connectionLabel`, `splitRef`, `modelName` | A connection's name and letter; split `codex-plan/gpt-…`; a readable name for `inherit` and the like |
| `modelOptionsUrl` | The address of the model list for a step's needs, to share the picker's data |
