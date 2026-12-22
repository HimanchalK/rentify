# Rentify: design rules

Airbnb for browsing (big photos, a booking box that stays in view), Vercel for the
dashboard and admin (neutral colours, thin borders, compact rows). Build new screens from
the pieces below instead of writing new styles.

## Colour (`src/app/globals.css`)

- Light and dark follow the system setting. Every colour is a token with a value for each.
- `primary`: main buttons. Near-black on light, near-white on dark.
- `brand` (teal): the logo and small highlights only, never a main button.
- `destructive`: errors, deleting, and count badges. `star`: ratings.
- No hex values in components.

## Layout (`components/layout/page.tsx`)

- Every page is a `<Page>`: `wide` (lines up with the navbar) or `form` (narrow).
  Login and register are the exception: one centred card.
- Start with `<PageHeader>`: title, one line of text, main action on the right.
- Split longer pages with `<Section>`.

## Buttons (`components/ui/button.tsx`)

- One filled button per group; the rest are `outline`. Deleting is `destructive`.
- The main button is always on the right, or last. On a phone, buttons fill the width.
- Buttons in a row are the same size.
- A link that looks like a button uses `buttonVariants()`. Never copy the classes by hand.

## Forms

- Label, field, hint, then error, with `space-y-2` between them.
- Long text uses `textareaClassName` and gets the full width.
- An error about one field stays under that field. A general form error is a toast
  (`useErrorToast(state)`).

## Messages

- Something just happened: a toast (Sonner). After a redirect such as `?ok=approved`, the page
  uses `<FlashToast>`.
- Something is still true, e.g. "this listing is deactivated": `<Alert>`, because it must not
  disappear after five seconds.

## Photos (`components/photos/`)

- Uploading: `<PhotoInput>`, never a bare file field. It previews, edits and shrinks photos in
  the browser. Item photos can be cropped; ID documents can only be rotated.
- An item's own page shows the whole photo (`<WholePhoto>`). Cards and thumbnails crop to fit,
  so grids stay even.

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
  and cannot be pressed twice.
- Tailwind's `scale-*` classes set the CSS `scale` property, so list `scale` in `transition-[...]`,
  not `transform`; otherwise the change jumps instead of animating.
- Nothing loops, except the spinner. With "reduce motion" on, movement becomes a plain fade.

## Account menu (`components/layout/user-menu.tsx`)

- The avatar shows initials. Its menu has the user's own pages and Log out.

## Before finishing a screen

Check phone and desktop, light and dark, an empty list, and a very long name.
