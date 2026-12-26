# LendLoop: Design System & UI Spec

> **For the AI assistant building this:** this file defines how LendLoop looks, feels and behaves. Follow it for every screen and component. Where it doesn't cover something, extend it in the same spirit; don't fall back to generic dashboard defaults. Read [the PRD](../product/prd.md) and [the architecture docs](../README.md) first for what the app does.

---

## 1. Design idea

**LendLoop is the neighbourhood tool shed: a pegboard of tools, each with a paper loan tag hanging off it.**

Hardware stores and community tool libraries hang a manila tag on every tool: name, category, who has it, when it's due back. That tag is our signature element. Every tool in the app appears as a **tool tag** card: a notched corner, a punched hole and a string loop, with the status written on it.

Everything around the tags stays **quiet, calm and orderly**: plain backgrounds, thin borders, clear type, generous spacing. The tags carry the personality; the rest of the interface stays out of the way.

**Why this fits the reviewers:** Fluence builds software for clinicians, where trust, clarity and accessibility matter more than flash. A calm interface with one memorable idea shows taste _and_ restraint.

### Principles

1. **One bold thing.** The tool tag is the only decorative element. No gradients, illustrations, glows or blobs anywhere else.
2. **Status is never colour alone.** Every status has a colour, an icon and a word.
3. **Say what happens.** Buttons name the action ("Request to borrow"), and the confirmation uses the same words ("Request sent").
4. **Show only what the viewer may see.** The UI mirrors the privacy rules: no owner names on the public page, first names only inside the app, never emails.
5. **Calm motion.** Animate only in response to an action. Nothing moves on its own.

---

## 2. Colour

### Core palette

| Token         | Hex       | Use                                                                                                |
| ------------- | --------- | -------------------------------------------------------------------------------------------------- |
| `paper`       | `#F4F6F3` | App background: a cool, slightly green-grey off-white (not cream)                                  |
| `paper-deep`  | `#E9EEEA` | Showcase panels on the landing page (hero preview, trust comparison, step visuals)                 |
| `surface`     | `#FFFFFF` | Panels, dialogs, inputs, table rows                                                                |
| `ink`         | `#1D2B33` | Primary text, headings: a deep blue-graphite, not black                                            |
| `ink-muted`   | `#55636B` | Secondary text, helper text, timestamps                                                            |
| `line`        | `#D5DCD8` | Dividers, panel and table borders (decorative only)                                                |
| `line-strong` | `#7F8C93` | **Input, select, checkbox and secondary-button outlines** (meets 3:1 against both white and paper) |
| `shed`        | `#2E6A4F` | **Primary action colour**: buttons, links, focus rings, the active nav item                        |
| `shed-dark`   | `#24553F` | Primary hover and pressed states                                                                   |
| `shed-tint`   | `#E3EFE8` | Selected chip background, subtle highlights                                                        |
| `manila`      | `#EFE3BF` | **Tool tag paper colour**. Used only on tool tags                                                  |
| `manila-edge` | `#D9C88F` | Tool tag border and string                                                                         |

Contrast (checked): `ink` on `paper` 13.4:1, `ink-muted` on `paper` 5.7:1, `ink-muted` on `manila` 4.9:1, white on `shed` 6.4:1, `ink` on `manila` 11.4:1, `line-strong` on white 3.5:1. Every status colour pair in the table below is between 5.2:1 and 7.1:1. All meet WCAG AA. If any token changes, recheck it with a contrast checker.

### Status colours

Each status uses a **light background with dark text and an icon**. Never use white text on a bright fill.

| Status               | Text colour | Background | Icon (lucide)   | Label     |
| -------------------- | ----------- | ---------- | --------------- | --------- |
| Available            | `#1F5C3F`   | `#DDEFE4`  | `CircleCheck`   | Available |
| On loan              | `#7A4E05`   | `#FBEBC8`  | `Clock`         | On loan   |
| Overdue              | `#9B2C22`   | `#F8DEDA`  | `AlertTriangle` | Overdue   |
| Returned             | `#55636B`   | `#E7ECEA`  | `Undo2`         | Returned  |
| Removed (admin only) | `#55636B`   | `#E7ECEA`  | `Ban`           | Removed   |
| Pending              | `#1E4E79`   | `#DFEAF5`  | `Hourglass`     | Pending   |
| Approved             | `#1F5C3F`   | `#DDEFE4`  | `Check`         | Approved  |
| Declined             | `#9B2C22`   | `#F8DEDA`  | `X`             | Declined  |
| Cancelled            | `#55636B`   | `#E7ECEA`  | `MinusCircle`   | Cancelled |

**Danger** (destructive buttons, error text): `#B3372B`, hover `#932C22`.

### Things to avoid

- No gradients, no glassmorphism, no tinted shadows.
- No pure black (`#000`) or near-black stand-ins. Use `ink`.
- Keep `manila` on tool tags only, so the tags stay special.

---

## 3. Typography

| Role                      | Typeface                                                             | Why                                                                                                   |
| ------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Display & headings        | **Bricolage Grotesque** (Google Fonts, variable)                     | Has character without being loud. Its slightly irregular, hand-set feel suits a community noticeboard |
| Body & UI                 | **Atkinson Hyperlegible Next** (Google Fonts)                        | Designed for legibility and low vision. It signals the accessibility mindset Fluence cares about      |
| Numbers in tables & dates | Atkinson Hyperlegible Next with `font-variant-numeric: tabular-nums` | Dates and counts line up in columns                                                                   |

Load both with `next/font/google` and expose them as CSS variables (`--font-display`, `--font-body`). Don't add a third typeface, and don't use monospace for labels.

### Type scale (rem, base 16px)

| Token         | Size / line-height         | Weight                          | Use                             |
| ------------- | -------------------------- | ------------------------------- | ------------------------------- |
| `display`     | 2.75 / 1.05 (mobile 2.125) | Bricolage 700, tracking −0.02em | Landing headline only           |
| `h1`          | 2 / 1.15 (mobile 1.625)    | Bricolage 650                   | Page titles                     |
| `h2`          | 1.375 / 1.25               | Bricolage 600                   | Section titles                  |
| `h3`          | 1.125 / 1.3                | Bricolage 600                   | Tool tag names, dialog titles   |
| `body`        | 1 / 1.6                    | Atkinson 400                    | Default text                    |
| `body-strong` | 1 / 1.6                    | Atkinson 700                    | Emphasis, table headers         |
| `small`       | 0.875 / 1.5                | Atkinson 400                    | Helper text, timestamps, badges |
| `tiny`        | 0.8125 / 1.4               | Atkinson 700                    | Tag category line only          |

### Rules

- **Sentence case everywhere**: headings, buttons, badges, nav. No all-caps labels, no letter-spaced eyebrow labels above headings.
- Don't style a single word differently inside a headline (no one italic, bold or coloured word).
- Body line length: **max 70 characters** (`max-w-[70ch]`).
- Headings use `text-wrap: balance`, and paragraphs use `text-wrap: pretty`.

---

## 4. Space, shape, elevation

**Spacing:** a 4px base. Use Tailwind's default scale and stick to 4, 8, 12, 16, 24, 32, 48 and 64px.

**Radius has a hierarchy.** Don't use one radius everywhere:

| Element                      | Radius                                        |
| ---------------------------- | --------------------------------------------- |
| Tool tag                     | 6px, plus a clipped notched corner (see §6.1) |
| Inputs, buttons, chips       | 8px                                           |
| Panels, tables, empty states | 12px                                          |
| Dialogs, sheets              | 16px                                          |
| Badges, avatar initials      | full (pill/circle)                            |

**Elevation:** almost flat. Panels and tables use a 1px `line` border with **no shadow**. Only two things lift:

- **Tool tags** have a short "hanging" shadow: `0 2px 0 rgba(29,43,51,0.08), 0 8px 16px -10px rgba(29,43,51,0.25)`.
- **Dialogs and dropdowns** use `0 16px 40px -12px rgba(29,43,51,0.30)` over a scrim of `rgba(29,43,51,0.45)`.

---

## 5. Layout

### Breakpoints (mobile-first)

| Name | Min width | Notes                                              |
| ---- | --------- | -------------------------------------------------- |
| base | 0         | Designs must work at **360px** wide                |
| `sm` | 640px     | 2-column tag grid                                  |
| `lg` | 1024px    | Top nav replaces the bottom tab bar, 3-column grid |
| `xl` | 1280px    | 4-column grid, max content width                   |

**Content width:** `max-w-6xl` (1152px), centred, with side padding of 16px on mobile, 24px on tablet and 32px on desktop. Text is **left-aligned** everywhere except the landing headline block.

### App shell

Desktop (≥1024px): a slim top bar.

```txt
┌──────────────────────────────────────────────────────────────────┐
│ ◯ LendLoop    Browse   My listings   Requests   Admin*     [Avatar]│
└──────────────────────────────────────────────────────────────────┘
  * Admin only appears for admins
```

Mobile (<1024px): a top bar with the logo and avatar, and a **bottom tab bar** with 3–4 items (icon + label, 56px tall, 44px+ touch targets), plus safe-area padding.

```txt
┌─────────────────────────┐
│ ◯ LendLoop     [Avatar] │
├─────────────────────────┤
│                         │
│        content          │
│                         │
├─────────────────────────┤
│ Browse  Listings  Requests  Admin* │
└─────────────────────────┘
```

The active nav item uses `shed` text plus a 2px `shed` underline (desktop) or a filled icon (mobile).

**Account menu:** the `[Avatar]` is the neighbour's first initial in a `shed` circle (no image). It opens a menu: "Signed in as {Name}", My listings, Requests, Sign out. It's built from Clerk's hooks rather than Clerk's prebuilt avatar, so these pages don't load Clerk's UI bundle.

**Primary action:** "List a tool" sits in the page header on desktop. On mobile it's a full-width button at the top of _My listings_, plus a compact button in the Browse header. No floating action button.

---

## 6. Signature component: the tool tag

### 6.1 Anatomy

```txt
        (string loop curving up out of the hole)
   ╭────────────────────────────╮
   │  ◯                          ╲   ← notched top-right corner
   │                              │
   │  Cordless drill               │  ← h3, Bricolage 600, ink
   │  Power tools                  │  ← tiny, Atkinson 700, ink-muted
   │                               │
   │  Good condition               │  ← small, ink-muted
   │  Lent by Ada  [✓ Trusted]     │  ← signed-in views only
   │ ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ │  ← dashed "perforation" divider
   │  [● Available]   Request →    │  ← status badge + action (text button)
   ╰───────────────────────────────╯
```

The arrow in the sketch marks where the button sits. The button text itself is just "Request to borrow", with no arrow glyph.

### 6.2 How to build it (CSS only, no images)

- **Shape:** `background: var(--color-manila)`, `border: 1px solid var(--color-manila-edge)`, radius 6px. Cut the top-right corner off at 18px with `clip-path: polygon(0 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 0 100%)`. (Draw the border on an inner wrapper or with a pseudo-element, because `clip-path` also clips the border.)
- **Punched hole:** a 14px circle at the top-left (inset 16px) filled with the page background (`paper`) and a 1px `manila-edge` ring, made with a `::before` pseudo-element.
- **String:** a thin curved line (1.5px, `manila-edge`) rising from the hole, drawn with an inline SVG `path`. It's decorative, so give it `aria-hidden="true"`.
- **Perforation:** `border-top: 1.5px dashed var(--color-manila-edge)`.
- **Hanging shadow:** see §4.
- **Unavailable state:** a tag that's on loan keeps its manila colour but shows the On loan badge and no Request button. A **removed** tag (admin view) gets `opacity: 0.6` and the Removed badge.

### 6.3 Interaction

- **The whole tag opens the tool's page.** The tool name is the one link, stretched over the tag with a pseudo-element, so the tag is a single tab stop and screen readers hear one link named after the tool. The action in the footer is a real button (or link) layered above it and works on its own.
- Hover (pointer devices only): the tag lifts 2px over 150ms, its shadow deepens and the name turns `shed` and underlines, so it reads as clickable anywhere. It never rotates: rotated dashed and 1px lines render jagged. Keyboard focus draws the focus ring around the whole tag. Under `prefers-reduced-motion`, only the shadow changes.
- Under the perforation, the footer always says what you can do next: **Request to borrow**, **Requested** (links to your sent requests), **Manage** on your own listing (links to My listings), or nothing while it's on loan.

### 6.4 The tag grid ("pegboard")

- Grid: 1 column at base, 2 at `sm`, 3 at `lg`, 4 at `xl`. Gap 20px.
- **Pegboard texture:** the grid area has a faint dot pattern behind the tags: `radial-gradient(circle, #DCE2DE 1.5px, transparent 1.6px)` at a `22px 22px` size on `paper`. Use it **only** behind tag grids. It's the one background texture in the app.

### 6.5 Public tag variant

On the public landing page, tags show **name + category only**, plus a quiet "Sign in to borrow" text button. No condition, lender or status beyond "Available" (the public list shows available tools only anyway).

---

## 7. Components

Build on **shadcn/ui** (Radix primitives) for accessible behaviour, restyled with these tokens. Icons come from **lucide-react** at 18px (20px in the bottom tabs), with 1.75 stroke width.

### Buttons

| Variant      | Style                                            | Use                                                                 |
| ------------ | ------------------------------------------------ | ------------------------------------------------------------------- |
| Primary      | `shed` fill, white text, `shed-dark` on hover    | One per view: "List a tool", "Request to borrow", "Approve"         |
| Secondary    | `surface` fill, `line-strong` border, `ink` text | "Cancel", "Edit", "Decline"                                         |
| Ghost / text | No border, `shed` text, always underlined        | In-tag actions, "View details"                                      |
| Danger       | `#B3372B` fill, white text                       | "Delete listing", "Remove listing" (always behind a confirm dialog) |

Height 44px (40px dense in tables), padding 16px, 8px radius, Atkinson 700 15px. Loading state: a spinner replaces the leading icon, the label stays the same, and the button is `aria-busy`. Don't add a "→" glyph to button text.

### Inputs and forms

- Label above the field (Atkinson 700 14px), helper text below (`small`, `ink-muted`), error text below in danger red with an `AlertCircle` icon.
- Field: 44px tall, `surface` fill, 1px `line-strong` border, 8px radius. Focus: a 2px `shed` ring with a 2px offset.
- Category and condition: a **Select** (Radix). Description: a textarea with a live character count ("120 / 500").
- **Date range:** two native `<input type="date">` fields side by side (stacked on mobile), labelled "From" and "Until". Use `min` to block past dates, and show "Up to 30 days" as helper text. Once both dates are valid, the helper becomes a `shed-tint` summary with a clock: "3 days, back on 24 Dec". Native pickers are accessible and mobile-friendly.
- Validate on blur and on submit. Keep what the user typed when the server rejects it.

### Category filter chips

A horizontally scrollable row (it wraps on desktop): All, Power tools, Hand tools, Garden, Kitchen, Camping, Cleaning, Other. Unselected chips have a `surface` fill and `line-strong` border; the selected chip uses the `shed-tint` fill, `shed` border and text, and a check icon. Category chips on Browse start with their category's 16px icon in `ink-muted` (the same icons as the landing page's tiles; "All" uses the grid icon); the check takes the icon's place while a chip is selected. Other chip groups (Show, My listings) have no icons. They're a single-select radio group (`role="radiogroup"`). The filter is kept in the URL (`?category=garden`), so it survives a refresh and can be shared.

### Status badge

A pill, 24px tall, `small` text in Atkinson 700, a 14px icon and the label, using the colours from §2.

### Trusted lender badge

A small `shed-tint` pill with a `BadgeCheck` icon in `shed` and the text "Trusted lender". It appears next to lender names, and in a tooltip on hover/focus: "Marked as trusted by a LendLoop admin."

### Tables (admin) → cards (mobile)

- Desktop: a full-width table in a 12px-radius panel. Header row in `paper` with `body-strong` 14px text. Rows 52px tall with 1px dividers, and tabular numbers for dates.
- Below `lg`: each row becomes a stacked list item with the label and value pairs. Don't use horizontal scrolling for primary data.

### Dialogs and sheets

- Desktop: a centred dialog, max 480px wide (560px for forms). Mobile: a **bottom sheet** with a drag handle.
- Title (h3), one line of context, then actions: secondary on the left, primary on the right. Destructive confirms name the object: "Remove 'Cordless drill'?"
- Focus is trapped inside, Esc closes, and focus returns to the trigger.

### Toasts

Bottom-centre on mobile, bottom-right on desktop. `ink` background with white text and a status icon. They disappear after 5s (errors stay until dismissed), sit in an `aria-live="polite"` region, and an Undo action appears where it's possible.

### Activity timeline (loan and request detail)

Behind an **Activity** text button (with a chevron, `aria-expanded`) on every request card, My requests and Incoming; it loads only when opened. A vertical list with a 2px `line` rail and small round markers:

```txt
  ● Reminder email sent to Tunde
  │ Today · 09:02
  ● Approval email sent to Tunde
  │ 3 days ago · 14:05
  ● Request approved by Ada
  │ 3 days ago · 14:05
  ● Borrow request sent by Tunde
    11 Dec, 09:30
```

The newest entry is at the top, at most 20. Every entry shows its day and time in plain text, never behind a hover: "Today · 14:05", "Yesterday · 21:36", "3 days ago · 18:30", then "12 Dec, 14:05" from a week back ("12 Dec 2025, 14:05" in another year). The admin Automations tab writes moments the same way. Entries, first names only:

- Steps: "Borrow request sent by Tunde", "Request approved by Ada", "Request declined" (no name: the app declines too), "Request cancelled by Tunde", "Marked as returned by Ada" (or "by an admin").
- Emails, one per notification ("Request", "Approval", "Decline", "Cancellation" email): "… sent to Ada"; "… to Ada is on its way" before the first try; "… to Ada didn't go through yet. It will retry automatically." while retrying; "… to Ada couldn't be sent." once it gave up.
- Reminders: "Reminder email sent to Tunde", or "Reminder failed to send. It will retry automatically."

Failed and retrying entries show in Overdue colours (text and marker). Loading shows three skeleton lines straight away; an error says "Couldn't load the activity." with **Try again**. The admin view adds an "Only failed" filter.

### Empty states

Left-aligned inside a dashed-border panel (12px radius): a dashed outline of a tool tag (notch, hole and string, in `manila-edge`), one heading, one sentence and one action. Error pages (not found, no access) use a 40px lucide icon in `ink-muted` instead, since there is nothing to fill. Examples:

- Browse, nothing listed: **No tools here yet.** "When neighbours list tools, they'll hang here." [List a tool]
- Filter, no results: **No garden tools right now.** "Try another category or check back later." [Show all tools]
- My listings: **You haven't listed anything yet.** "Lend a tool you don't use every day." [List a tool]
- Incoming requests: **No requests waiting.** "We'll email you when a neighbour asks to borrow something."
- My requests: **You haven't borrowed anything yet.** [Browse tools]

### Loading

Skeletons that match the final shape (tag-shaped skeletons in the grid, row skeletons in tables), in a flat `#E7ECEA` with no shimmer animation, shown straight away: a blank gap before them reads as broken.

- Pages render their first data on the server, so arriving on a page shows content, not a skeleton.
- A list never empties while it loads something new: changing a filter keeps the current items on screen, faded and marked busy, until the new ones arrive.
- Skeletons appear only when there is nothing at all to show yet.
- **Offline:** a slim amber bar under the header after 2 seconds without a connection ("You're offline. LendLoop reconnects by itself; nothing is sent until then."). Forms refuse to send while offline and say so; a send still unanswered after 10 seconds says "Still sending…". When the connection returns, the session is restored without a reload.

---

## 8. Screens

### 8.1 Public landing (`/`)

A real product page in the same calm language: it shows the app itself, built from the app's
own components. No stock photos, gradients, illustrations or load animations, and no section
that sits empty.

```txt
┌────────────────────────────────────────────────────────────────────┐
│ ◯ LendLoop    How it works  Categories  Trust and safety  [Sign in] │  sticky
├────────────────────────────────────────────────────────────────────┤
│  Borrow what you need.        ░ deep pegboard ░░░░░░░░░░░░░░░░░░░░ │
│  Lend what you don't.         ░ [tool tag: Cordless drill] [toast] ░ │
│  One line of intro            ░ [Lent by Ada, Trusted]             ░ │
│  [Sign in to lend or borrow]  ░            [request card:          ░ │
│  See how it works             ░             Decline / Approve]     ░ │
│  Free · You approve · Reminders ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
├────────────────────────────────────────────────────────────────────┤
│  Available right now: live tags, only once tools exist              │
├────────────────────────────────────────────────────────────────────┤
│  How it works: (1)──────── (2)──────── (3)   steps on a line         │
├────────────────────────────────────────────────────────────────────┤
│  What neighbours lend: 7 category tiles + "Browse everything"       │
├────────────────────────────────────────────────────────────────────┤
│  Trust and safety: [visitor sees] [neighbour sees]   four points    │
├────────────────────────────────────────────────────────────────────┤
│  Got a drill gathering dust?   (shed band)   [List your first tool]  │
├────────────────────────────────────────────────────────────────────┤
│  LendLoop · tagline · demo note                     footer links    │
└────────────────────────────────────────────────────────────────────┘
```

- **Hero:** two columns from 1024px. The right side is a preview of the app on the deep
  pegboard (`paper-deep`): a full tool tag as a signed-in neighbour sees it, the incoming
  request card with Decline and Approve, and a reminder toast. Example content ("Cordless
  drill", "Ada", "Tunde"); the preview is `aria-hidden` and holds nothing focusable (actions are
  styled spans). On phones it stacks the tag above the request card and drops the toast.
- **Available right now:** rendered only when there are available tools, directly under the
  hero; public tags show **name and category only**. Never an empty box on this page.
- **How it works:** three numbered steps joined by a line on wide screens, because they really
  are a sequence; each has a small visual from the app's parts on the deep pegboard.
- **Categories:** tag-styled tiles (manila icon square, label, one-line blurb) linking to
  `/tools?category=<slug>`, plus a dashed "Browse everything" tile; signed-out visitors sign in
  and come back to the filtered list.
- **Trust and safety:** a side-by-side figure, "What a visitor sees" (name and category) and
  "What a signed-in neighbour sees" (plus condition, first name, trusted badge), with a caption
  that says the same in words; beside it, four short points with icons.
- **Closing band:** the one full-bleed `shed` block on the page, white text, a white button.
- **Sections** alternate `paper` and `surface` with a 1px `line` between them; section titles
  are 2rem at desktop (1.625rem on phones). `paper-deep` (`#E9EEEA`) is reserved for showcase
  panels so they stand apart from both.
- **Signed in or not:** the page reads only this app's Clerk session cookie
  (`__client_uat_<suffix>`, never another app's on the same host) to word its actions. Signed
  out: **Sign in** (header), **Sign in to lend or borrow** (hero, the brief's words), **Sign in
  to borrow** (tags), **Sign in to lend** (closing band); each goes to its page through sign-in.
  Signed in: **Browse tools** and the Clerk avatar menu in the header, **Browse tools** in the
  hero, **Request to borrow** on tags, **List a tool** in the closing band.
- **Performance:** fully static. No Convex client, and Clerk loads only for a visitor who is
  signed in, after the page is shown (for the avatar). Links into the signed-in area don't
  prefetch, so their code never reaches a first or signed-out visit.

### 8.2 Browse (`/tools`)

```txt
 Tools                                          [List a tool]
 [All] [Power tools] [Garden] [Kitchen] [Camping] ...
 ┌ Show: (•) Available only  ( ) Everything ┐
 ░ [tag] [tag] [tag]   ← pegboard grid ░
```

- Tags show name, category, condition, lender first name (+ trusted badge), status and the action.
- Filters live in the URL: `?category=garden` and `?show=all` (the default, "Available only",
  stays out of the URL). They change instantly, without reloading the page.
- The first 24 tools render on the server; "Show more tools" loads the next 24.
- Your own tools appear with a "Your listing" note instead of a Request button.
- The tool's name opens its page (`/tools/<id>`): the title with a category chip, then the tag on
  its pegboard beside a panel. The panel opens with the lender ("Lent by", the first name in bold
  Bricolage, the trusted badge; no avatar), then condition and category as small square chips and
  "About this tool". Its footer, on `paper`, holds the page's one primary button, "Request to
  borrow", with "Ada decides, and you'll get an email either way." beside it (or why you can't:
  your listing, on loan, already requested).
- **Request flow:** "Request to borrow" opens a dialog or sheet with the tool name, From/Until dates, and an optional short note → [Send request] → toast "Request sent. Ada will get an email." → the tag shows "Requested" for you.

### 8.3 My listings (`/my/listings`)

- The same pegboard grid, showing only your tools, each with Edit (secondary) and a ⋯ menu containing "Delete listing".
- Filter chips **All / Available / On loan**, kept in the URL (`?show=on_loan`), each with its own empty state.
- A tool on loan shows who has it and the due date ("With Tunde until 20 Dec"). Edit and Delete are disabled, with the reason in a tooltip: "You can edit this after it's returned."
- "List a tool" opens a form (a sheet on mobile, a dialog on desktop): Name, Category, Condition, Description.

### 8.4 Requests (`/requests`)

One **Requests** page with two tabs: **Incoming** (requests on my tools) and **My requests** (requests I've made; `?tab=sent`). Keep it in the URL as `?tab=incoming`.

Each request is a **row card**: a flat panel with a 1px border, _not_ a manila tag. Manila is only for tools.

```txt
 ┌───────────────────────────────────────────────────────┐
 │ Cordless drill                         [⏳ Pending]    │
 │ **Tunde** wants it  [📅 14–18 Dec · 5 days]            │
 │ ▌"Putting up shelves this weekend."                   │
 │                              [Decline]  [Approve]     │
 └───────────────────────────────────────────────────────┘
```

- **Who:** the other person's first name in bold, then what they did: "wants it", "has it",
  "borrowed it" or "asked for it" (incoming); "You asked **Micheal**" (sent). No avatars.
- **Dates:** a neutral badge with a calendar icon, "14–18 Dec · 5 days".
- **Note:** a quote block that fits its text (at most 60 characters wide): a 3px `line-strong`
  bar on `paper-deep`.
- **State line** under it, semibold: "Due back 24 Dec.", "Returned 22 Dec."; overdue in bold
  Overdue red.
- **Status badge** top right, with its icon; **actions** bottom right, stacked full width on
  phones.
- The page header adds "**2 waiting for you.**" in `shed` while any request needs an answer.

- **Incoming** is split into "Waiting for you", "On loan" (with [Mark as returned]) and "Past", each paging on its own with "Show more".
- The number of requests waiting for you shows beside **Requests** in the nav (desktop and the bottom tab bar) and on the Incoming tab, so lenders see new requests from any page.
- The tool name on each row links to the tool's page.
- **My requests** shows the status, dates and the loan's due date; every card, in either tab, has the activity timeline (expandable).
- **Overdue** loans get an Overdue badge plus a line: "Due back 3 days ago. A reminder was sent today." ("yesterday", "2 days ago"; "The reminder didn't go through yet. It will retry automatically." if it failed; no second sentence before the first reminder).
- Approve and decline respond instantly (optimistic UI) and roll back with an error toast if the server rejects them.

### 8.5 Admin (`/admin`)

- Tabs: **Listings**, **Loans**, **Lenders** and **Automations**, in the URL with each tab's filter (`?tab=loans&show=overdue`, `?tab=automations&show=reminders&failed=1`). Every tab stays mounted, so switching is instant.
- **Data table:** a real `<table>` in a 12px panel from 1024px (header row on `paper`, 52px rows, tabular numbers), stacked label-and-value cards below. Pagination under it: Rows per page (10, 20, 50), "Rows 11–20", Previous and Next; Next loads the next block from the server only when the loaded rows run out. Changing a filter keeps the current rows on screen, faded, and goes back to page 1.
- **Listings:** Show **Listed** / **Removed**. Tool (link), Category, Lender (with trusted badge), Status, Listed, and **Remove listing** (danger) behind a confirm that names the tool, asks for a reason (3–200 characters, kept for other admins) and says pending requests are declined (and that a loan in progress carries on). Removed rows show who removed it, when, and why.
- **Loans:** Show **Active** / **Overdue** / **Returned**. Tool, Borrower, Lender (first names), the date badge, Status, Due back (red when overdue) or Returned, and **Mark as returned** on open loans, behind a confirm that says it records the admin as the one who closed it.
- **Lenders:** Name (with an Admin badge), Tools listed, Loans completed (both capped at "99+"), Joined, and a **Trusted lender** switch with a visible label ("Trusted" / "Not trusted") and "Changed by Admin, 23 Dec" under it. The switch changes at once and rolls back with an error toast if refused.
- **Automations:** Show **Notifications** / **Reminders**, and an **Only failed** switch with a visible label. Notifications: Event ("Approval email"), Tool, To (first name), Status (Delivered, Waiting, Retrying, Failed: colour, icon and word), Attempts ("2 of 5"), Last error, Queued, and Delivered or next try. A failed row has **Try again** behind a confirm ("Send the approval email to Tunde again?", five more tries); toast "Notification queued". Reminders: Tool, Borrower, Day, Status (Sent, Failed), Detail, When. Empty states: "No notifications yet." / "No failed notifications." / "No reminders yet." / "No failed reminders." This tab alone may say "outbox" and "attempt". It shows the reviewers the reliability work.
- A non-admin opening `/admin` gets the no-access view from the server; no admin layout or data reaches them.
- No emails anywhere in the admin UI (data minimisation).

### 8.6 Errors and edge pages

- **403 (not allowed):** "You don't have access to this page. It's only available to LendLoop admins." [Back to tools]
- **404:** "That tool isn't on the board anymore. It may have been removed by its owner." [Browse tools]
- **Network or server error:** an inline panel with what failed and a [Try again] button. Never a blank screen.

---

## 9. Responsiveness checklist

- Works at **360px, 390px, 768px, 1024px and 1440px**. Check each page at these widths.
- No horizontal scrolling at any width, except the category chip row, which scrolls with a fade edge.
- Touch targets ≥ **44×44px**, and ≥ 8px between adjacent targets.
- Dialogs become bottom sheets below 640px.
- Tables become stacked lists below 1024px.
- The bottom tab bar respects `env(safe-area-inset-bottom)`.
- Use `dvh` units for full-height sheets, so mobile browser toolbars don't cut them off.
- Images: there are none by design. Tags are pure CSS, so pages stay fast.

---

## 10. Accessibility (WCAG 2.2 AA)

- Colour contrast ≥ 4.5:1 for text and ≥ 3:1 for UI borders and icons (the palette above passes).
- **Visible focus everywhere:** a 2px `shed` outline with a 2px offset, using `:focus-visible`. Never remove outlines.
- Use semantic HTML: `<nav>`, `<main>`, `<header>`, one `<h1>` per page, real `<button>` and `<a>` elements, and a `<table>` for tabular data.
- A "Skip to content" link appears as the first focusable element.
- Every form field has a `<label>`. Errors are linked with `aria-describedby` and announced.
- Status badges include text, never colour alone. Decorative SVGs (the tag string, pegboard) use `aria-hidden`.
- Toasts use `aria-live="polite"`; errors use `role="alert"`.
- The app is fully keyboard-operable: tabs, chips (arrow keys within the group), dialogs, menus and switches.
- `prefers-reduced-motion`: turn off the tag tilt and sheet slide, and fade only.
- Use `lang="en"` and descriptive page `<title>`s ("Requests · LendLoop" is fine for titles).

---

## 11. Motion

| Moment                   | Motion                                                                        | Duration / easing                    |
| ------------------------ | ----------------------------------------------------------------------------- | ------------------------------------ |
| Tag hover (pointer only) | Lift 2px, deeper shadow (no rotation)                                         | 150ms ease-out                       |
| Dialog open              | Fade + scale from 0.98                                                        | 180ms ease-out                       |
| Bottom sheet             | Slide up                                                                      | 220ms cubic-bezier(0.2, 0.8, 0.2, 1) |
| Approve / decline        | The badge cross-fades to its new status, and the row moves to its new section | 200ms                                |
| Toast                    | Fade + 8px rise                                                               | 160ms                                |

Never use entrance animations on page load, scroll-triggered reveals, parallax or looping animations.

---

## 12. Copy and voice

Plain, friendly and direct, like a helpful neighbour. Use sentence case, no exclamation marks in system messages, and no jargon ("webhook", "mutation" and "outbox" never appear in user-facing text, except on the admin Automations tab).

**Fixed vocabulary.** Use these exact words everywhere:

| Action             | Button                           | Success toast                               |
| ------------------ | -------------------------------- | ------------------------------------------- |
| Create a listing   | List a tool                      | Tool listed                                 |
| Edit               | Save changes                     | Changes saved                               |
| Delete own         | Delete listing                   | Listing deleted                             |
| Admin remove       | Remove listing                   | Listing removed                             |
| Borrow             | Request to borrow → Send request | Request sent. {Name} will get an email.     |
| Cancel own request | Cancel request                   | Request cancelled                           |
| Approve            | Approve                          | Request approved. {Name} will get an email. |
| Decline            | Decline                          | Request declined                            |
| Return             | Mark as returned                 | Marked as returned                          |
| Trust              | Trusted lender switch            | {Name} is now a trusted lender              |
| Untrust            | Trusted lender switch            | {Name} is no longer a trusted lender        |
| Retry (admin)      | Try again                        | Notification queued                         |

**Error messages** say what happened and what to do, and don't apologise:

- "Those dates don't work. The end date must be on or after the start date, within 30 days."
- "This tool was just borrowed by someone else. Pick another tool or check back later."
- "You can only edit your own listings."
- "Couldn't save your changes. Check your connection and try again."

**Dates:** "14 Dec", or "14 Dec 2026" outside the current year. The activity timeline always shows the time with the day ("Yesterday · 21:36", "3 days ago · 18:30", "12 Dec, 14:05"), in plain text rather than a tooltip, which nobody would know to hover. Use the viewer's local time zone.

---

## 13. Tailwind 4 tokens (`app/globals.css`)

```css
@import "tailwindcss";

@theme {
  --color-paper: #f4f6f3;
  --color-paper-deep: #e9eeea;
  --color-surface: #ffffff;
  --color-ink: #1d2b33;
  --color-ink-muted: #55636b;
  --color-line: #d5dcd8;
  --color-line-strong: #7f8c93;
  --color-shed: #2e6a4f;
  --color-shed-dark: #24553f;
  --color-shed-tint: #e3efe8;
  --color-manila: #efe3bf;
  --color-manila-edge: #d9c88f;
  --color-danger: #b3372b;
  --color-danger-dark: #932c22;

  --color-status-available-fg: #1f5c3f;
  --color-status-available-bg: #ddefe4;
  --color-status-loan-fg: #7a4e05;
  --color-status-loan-bg: #fbebc8;
  --color-status-overdue-fg: #9b2c22;
  --color-status-overdue-bg: #f8deda;
  --color-status-neutral-fg: #55636b;
  --color-status-neutral-bg: #e7ecea;
  --color-status-pending-fg: #1e4e79;
  --color-status-pending-bg: #dfeaf5;

  --font-display: var(--font-bricolage), ui-sans-serif, system-ui, sans-serif;
  --font-body: var(--font-atkinson), ui-sans-serif, system-ui, sans-serif;

  --radius-tag: 6px;
  --radius-control: 8px;
  --radius-panel: 12px;
  --radius-dialog: 16px;

  --shadow-tag: 0 2px 0 rgb(29 43 51 / 0.08), 0 8px 16px -10px rgb(29 43 51 / 0.25);
  --shadow-dialog: 0 16px 40px -12px rgb(29 43 51 / 0.3);
}

body {
  background: var(--color-paper);
  color: var(--color-ink);
  font-family: var(--font-body);
}

h1,
h2,
h3,
.font-display {
  font-family: var(--font-display);
  text-wrap: balance;
}
p {
  text-wrap: pretty;
}

:focus-visible {
  outline: 2px solid var(--color-shed);
  outline-offset: 2px;
}

.pegboard {
  background-color: var(--color-paper);
  background-image: radial-gradient(circle, #dce2de 1.5px, transparent 1.6px);
  background-size: 22px 22px;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 14. Definition of done (UI)

- [ ] Every screen in §8 matches its wireframe at 360px and 1440px.
- [ ] Tool tags render exactly as in §6 (notch, hole, string, perforation, hanging shadow) in the Browse, My listings and landing grids.
- [ ] Manila appears **only** on tool tags, and the pegboard texture only behind tag grids.
- [ ] No all-caps labels, no gradients, no "→" in button text, and no single highlighted word in headlines.
- [ ] All statuses show an icon + word + colour.
- [ ] Every action uses the vocabulary in §12, and toasts echo the button wording.
- [ ] Keyboard-only run-through works: browse → filter → request → approve → return.
- [ ] Lighthouse accessibility score ≥ 95 on the landing page, Browse and Requests.
- [ ] Empty, loading and error states exist for every list.
- [ ] Reduced-motion mode is checked.
