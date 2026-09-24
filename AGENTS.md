# AGENTS.md

Also read `MEMORY.md` for product learnings and invariants. Keep hard enforceable rules here; do not paste MEMORY history into this file.

## Commit messages

- Written in English.
- Semantic (Conventional Commits style, e.g. `feat:`, `fix:`, `refactor:`, `chore:`).
- Short and concise.
- Must not contain any wording that references AI, Cursor, or agents.
- Must not include a `Co-authored-by` trailer (or any other co-author line).

## Plumbing strip

When the Done check fails, rewrite **only the HEAD commit message**. Keep the same tree and the same parent. Do not rebase older commits. Never force-push `master`.

A commit-msg hook may append a co-author trailer during `git commit` and again during `git commit --amend`. If amend is rejected, or the trailer is still present after amend, the tip is still invalid. Use the commit-tree commands below. They write the commit object directly, so hooks do not run and cannot put the trailer back.

**1. Stay off `master`.**

```bash
git rev-parse --abbrev-ref HEAD
```

Stop if that prints `master`.

**2. Clean the message.** Drop trailer lines that fail the Done check. Do not edit the subject just because it names a file such as `AGENTS.md`.

```bash
git log -1 --format='%B' | awk '
  BEGIN { IGNORECASE = 1 }
  /^[[:space:]]*Co-authored-by:/ { next }
  /^[[:space:]]*Co-author:/ { next }
  /Made-with:[[:space:]]*Cursor/ { next }
  /cursoragent/ { next }
  { lines[++n] = $0 }
  END {
    while (n > 0 && lines[n] ~ /^[[:space:]]*$/) n--
    for (i = 1; i <= n; i++) print lines[i]
  }
' > /tmp/commit-msg.clean
```

If a remaining line attributes the change to Cursor, AI, or an agent, delete that line from `/tmp/commit-msg.clean` before continuing.

**3. Unpushed tip (preferred):** amend, skipping hooks so the trailer is not re-injected. Then print the message.

```bash
git status -sb
git commit --amend -F /tmp/commit-msg.clean --no-verify
git log -1 --format='%B'
```

`git status -sb` should show no upstream, or `ahead` of the upstream. If the Done check now passes, push normally when you are ready:

```bash
git push -u origin HEAD
```

**4. Amend blocked, or the trailer came back:** replace the tip with plumbing. This keeps the author and the tree, and changes the message only.

```bash
branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" = "master" ] || [ "$branch" = "main" ]; then
  echo "refusing to rewrite $branch" >&2
  exit 1
fi

tree=$(git rev-parse 'HEAD^{tree}')
parent=$(git rev-parse 'HEAD^')
new=$(
  GIT_AUTHOR_NAME="$(git log -1 --format='%an')" \
  GIT_AUTHOR_EMAIL="$(git log -1 --format='%ae')" \
  GIT_AUTHOR_DATE="$(git log -1 --format='%ad' --date=raw)" \
  git commit-tree "$tree" -p "$parent" -F /tmp/commit-msg.clean
)
git update-ref "refs/heads/$branch" "$new"
git log -1 --format='%B'
```

**5. Tip already pushed on this feature branch:** after step 3 or step 4, update only that branch.

```bash
git push --force-with-lease origin HEAD
```

Do not force-push `master`. Do not run `git push --force origin master`.

## Done check

`git log -1 --format='%B'` must not match any of: `Co-authored-by`, `cursoragent`, `Made-with: Cursor`, or the words Cursor, AI, agent used as attribution. If it does, HEAD is invalid — run the plumbing strip above. Leaving the trailer because amend was blocked or re-injected is the bug this section exists to prevent.
