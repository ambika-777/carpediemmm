# Poetry & Journal Space for Ambika

A private, cosy place to write poems and journal entries, saved safely so they're there on any device.

## What you'll get
- **Sign in** with email and password, so your writing stays private to you.
- **Home / library**: all your pieces in one place, with filters for Poems or Journal, a search box, and tags.
- **Writing page**: a calm, distraction-free page with a title, the text, a type (poem or journal), a mood (like calm, sad, hopeful, restless) and tags. It saves automatically as you type.
- **Poem view**: poems shown with line breaks kept, in a pretty serif font like a printed book page.
- **Journal view**: entries grouped by date, like a diary.
- **Favourites**: star the pieces you love most.
- **Daily prompt**: a small writing prompt on the home page when you feel stuck.

## Look and feel
Soft paper-like background, warm ink colours, elegant serif headings, plenty of space. It should feel like a handmade notebook, not a tool.

## Technical details
- Enable Lovable Cloud; email/password auth.
- Table `entries` (id, user_id → auth.users, type poem|journal, title, body, mood, tags text[], is_favorite, created_at, updated_at) with grants + RLS scoped to auth.uid().
- Routes: /auth, /, /write/new, /entry/$id (edit/view), protected via auth guard.
- Autosave with debounced update; prompts from a static list.

## Optional ideas
- Export a poem as a nice image to share.
- Private writing streak counter.
