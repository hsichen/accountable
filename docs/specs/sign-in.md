# Spec: signing in and people

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. Signing out is in the user menu, in `common.md`. How the server checks a sign-in is in `system.md`.

## People

- **Everyone who uses Accountable is added in Supabase's dashboard**, with an email, a password and a display name. There's no sign-up page, and Accountable has no screen for managing people.
- **Everyone can do everything.** There are no roles.
- **A person's name** is the display name set in Supabase, or the part of their email before the @ if there's none. It's shown wherever Accountable says who added or changed something.
- **Initials** are the first letters of the name's first and last words, in capitals, or its first letter if it's one word: "Dana Reyes" is DR, "dana.reyes" is D.
- **A changed name** shows everywhere after that person next signs in.
- **Someone removed in Supabase** can no longer sign in, and their name stays on what they added and changed.

## The sign-in screen

- It shows on its own, with no menu bar, on the page background: the name Accountable, then a white panel, black in dark mode, headed "Sign in", with Email and Password fields and a **Sign in** button.
- It opens with the cursor in Email. Enter signs in. Browsers and password managers can fill both fields.
- While it waits, the button says "Signing in…" and can't be pressed again.
- **Problems** are explained in plain words:
  - An empty field: "Enter your email" or "Enter your password", beside the field.
  - A wrong email or password: "That email and password don't match. Ask whoever runs Accountable to reset your password if you've forgotten it." It doesn't say which of the two is wrong.
  - Supabase can't be reached: "Accountable can't reach its sign-in service. Check your internet connection, then try again."
- There's no link to sign up or to reset a password.
- It follows the theme like every other screen, as `look.md` says.

## Signed in and signed out

- **Signed out, every address shows the sign-in screen** in place of its page. Signing in opens the page that was asked for, so a shared link to `/deals/12` lands on that deal.
- **Every request to the API needs a sign-in.** Without one, or with one that has run out or been changed, it's refused and nothing is read or saved.
- **A sign-in lasts** in that browser until you sign out, across reloads, restarts and closing the tab, unless Supabase ends it.
- **Signing out** returns to the sign-in screen and leaves none of the records in the browser, so the next person to use it sees nothing until they sign in.
- **On this computer without the Supabase settings**, the sign-in screen says "Running on this computer, with no Supabase settings." in place of the fields, and has one button, **Sign in as Local user**. Local user is a stand-in, so Accountable works offline as it did before sign-in. `system.md` says when it's used.
