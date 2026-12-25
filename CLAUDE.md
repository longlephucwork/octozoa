# Instructions for Claude in this repository

## Commit author

Commits made here must carry the repository owner's name as author, not "Claude".

Before the first commit of a session, set the author from the owner's own latest commit:

```bash
git config user.name "$(git log --format=%an --perl-regexp --author='^(?!Claude)' -1)"
git config user.email "$(git log --format=%ae --perl-regexp --author='^(?!Claude)' -1)"
```

If that finds nothing, ask the owner for the name and email to use. Keep the `Co-Authored-By` line at the end of the commit message.
