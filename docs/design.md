# Rentify: design rules

Product tiles and big photos for browsing, with one blue for everything you can press. The
dashboard and admin stay quieter: thin borders and compact rows. Build new screens from
the pieces below instead of writing new styles.

## Colour (`src/app/globals.css`)

- Light and dark follow the system setting. Every colour is a token with a value for each.
- `primary` (blue): main buttons. A lighter blue with dark text in the dark theme.
- `brand`: the logo and small highlights. The same blue as `primary`.
- `tile-coral`, `tile-sky`, `tile-mint`, `tile-lilac`: behind category pictures only. Text on
  them is `tile-ink`, in both themes.
- `destructive`: errors, deleting, and count badges. `star`: ratings.
- No hex values in components.

## Layout (`components/layout/page.tsx`)

- Every page is a `<Page>`: `wide` (lines up with the navbar) or `form` (narrow).
  Login and register are the exception: one centred card (`<AuthCard>`).
- Start with `<PageHeader>`: title, one line of text, main action on the right.
- Split longer pages with `<Section>`.

## Buttons (`components/ui/button.tsx`)

- One filled button per group; the rest are `outline`. Deleting is `destructive`.
- The main button is always on the right, or last. On a phone, buttons fill the width.
- Buttons in a row are the same size.
- A link that looks like a button uses `buttonVariants()`. Never copy the classes by hand.

## Forms

- Label, field, hint, then error: use `<Field>`, which spaces them and shows the error.
- Long text uses `textareaClassName` and gets the full width.
- An error about one field stays under that field. A general form error is a toast
  (`useFormAction` shows it).
- A new form uses `useFormAction(action)` for its action, errors and typed values.

## Messages

- Something just happened: a toast (Sonner). After a redirect such as `?ok=approved`, the page
  uses `<FlashToast>`.
- Something is still true, e.g. "this listing is deactivated": `<Alert>`, because it must not
  disappear after five seconds.

## Photos (`components/photos/`)

- Showing an item: `<ItemPhoto>`. Cards are always 4:3, whatever shape was uploaded. Without a
  photo it shows the faded category picture and "No photo yet", so nobody takes it for the item.
- Category pictures are ours (`public/categories/`), never a user's photo, so the home page
  looks the same whatever people upload. A category without a picture gets a plain tile.
- The upload form shows the main photo cut exactly as its card will be; Adjust changes the cut.
- Uploading: `<PhotoInput>`, never a bare file field. It previews, edits and shrinks photos in
  the browser. Item photos can be cropped; ID documents can only be rotated.
- An item's own page shows the whole photo (`<WholePhoto>`). Cards and thumbnails crop to fit,
  so grids stay even.

## Search and dates

- Home page: `<SearchBar>` (what, where, when), then `<CategoryTiles>`, then the newest items.
- Dates in a search use `<DateRangeField>`. The chosen days go along to the item page and fill
  in the booking form.

## Dashboard

- "Needs you now" comes first, as big `<BookingCard>`s: late returns, then new requests.
- Everything else is a compact `<BookingRow>`. Groups with nothing in them are left out.

## Badges (`components/ui/badge.tsx`)

- `<Badge>` names a state (Approved, Active). `<StatusBadge>` does it for bookings.
- `<CountBadge>` is red and means "you have something to do". It hides at zero and stops at 99+.
- The navbar counts are read on the server, so they update when a page loads or after an
  action, not live.

## Motion

- Everything is under 300ms and uses `ease-out`. Movement is only `transform` and `opacity`.
- `animate-rise`: new messages and opened forms. `stagger`: lists and grids, one after another.
  `animate-pop`: a badge whose count changed, or the star just picked.
- `<SubmitButton>` for every form that calls a Server Action: it shows a spinner while sending
  and cannot be pressed twice. `<ActionButton>` is a whole form with only that button, for
  actions that just need an id (approve, cancel, delete).
- Tailwind's `scale-*` classes set the CSS `scale` property, so list `scale` in `transition-[...]`,
  not `transform`; otherwise the change jumps instead of animating.
- Nothing loops, except the spinner. With "reduce motion" on, movement becomes a plain fade.

## Account menu (`components/layout/user-menu.tsx`)

- The avatar shows initials. Its menu has the user's own pages and Log out.

## Before finishing a screen

Check phone and desktop, light and dark, an empty list, and a very long name.
