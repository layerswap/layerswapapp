# eslint-plugin-no-conditional-literals-in-jsx

Private ESLint plugin used by the widget. Its two JSX rules help React update text when browser translation tools have modified the underlying text nodes.

| Rule | What it checks |
| --- | --- |
| `no-conditional-literals-in-jsx` | A logical expression containing a literal next to raw text or a sibling value expression. |
| `no-unwrapped-jsx-text` | Text and expressions that need their own element when rendered alongside other children. The rule provides fixes. |

For example, give each piece of text its own element when part of a label is conditional.

```jsx
<div>
  <span>Transfer</span>
  {pending && <span> pending</span>}
</div>
```

## Run from the repository root

```sh
pnpm install
pnpm test:lint
```

The [root ESLint config](../../.eslintrc.json) enables both rules. To add rule cases, edit the [plugin tests](tests.js).
