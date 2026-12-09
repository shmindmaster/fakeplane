# Refund-bot example

A synthetic support-bot system prompt, before and after. It is not taken from any real product.

```text
uvx prompt-safeguards examples/refund-bot/system_prompt.md          # 0/100
uvx prompt-safeguards examples/refund-bot/system_prompt.fixed.md    # 20/100
```

`system_prompt.fixed.md` is the thin prompt plus four sentences that `prompt-safeguards` prints under "add:". A sentence in a prompt is a request, not a control: put the same rules in code too.
