# caveman

Talk like smart caveman. Same brain, fewer tokens.

## What it does

Makes the model answer first and cut the ceremony: no greeting, hedging,
filler, recap, or closer. Articles drop when the sentence still reads in one
pass. Code, commands, paths, numbers, and exact error strings never change.

Caveman is one of three sibling skills:

| Skill | Command | What change |
|-------|---------|-------------|
| `caveman` | `/caveman` | The voice. Default. Answer first, fluff gone, every fact kept. |
| `ultracave` | `/ultracave` | Grammar stripped. Fragments, one word when one word is enough, each fact once. |

`/caveman ultra` works as an alias.

## How to invoke

```
/caveman              # the voice (default)
/caveman status       # show current mode without changing it
/ultracave            # grammar stripped
stop caveman          # back to normal prose
```
