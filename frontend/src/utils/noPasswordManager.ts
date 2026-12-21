// Props for inputs that are not a login. Password managers (Bitwarden, 1Password, LastPass) look at a field's
// name, label and neighbours to guess whether it is a username or password, and offer to fill it. A field
// labelled "username" for adding a teammate, or a form with one text field and a button, looks like a login.
// `autocomplete="off"` alone is ignored by some of them, so each one's own opt-out is set too.
export const noPasswordManager = {
  autoComplete: 'off',
  'data-bwignore': 'true',
  'data-1p-ignore': 'true',
  'data-lpignore': 'true',
  'data-form-type': 'other',
} as const
