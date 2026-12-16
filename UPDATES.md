# Updates page

`updates.json` is the only place a release is recorded. `updates.html` is generated from it,
and the page's structured data comes from the same file, so the page and the data cannot
disagree.

Shipping a change:

```
node scripts/add-update.mjs --ar "الجملة بالعربي" --en "The sentence in English"
node scripts/check-updates.mjs
git add -A && git commit -m "..." && git push
```

- `add-update.mjs` appends the entry with today's date in Cairo time, then rebuilds the page.
  Pass `--date YYYY-MM-DD` for a change that shipped earlier.
- `check-updates.mjs` fails if `updates.html` does not match `updates.json`. Run it before
  every push; a change that ships with no entry fails here instead of going out silently.
- Never edit `updates.html` by hand: the next build overwrites it.
