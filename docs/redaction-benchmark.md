# Redaction benchmark

Rules version 1.0.0. Made by `pnpm bench:redact`, which you can run yourself. Every secret here is fake and
built at runtime, so none is in this repository.

- **Caught:** 86 of 86 samples
- **Harmless text left alone:** 18 of 18

These samples were written by hand to cover each format in the places it turns up in logs. They show what the rules
do; they are not a random sample of real logs, so don't read the first number as a real-world catch rate.

## Secrets

Single tokens are each tried in a sentence, as NAME=value, in JSON, in a URL, split by a colour code, with Windows line ends. "Right label" counts samples where the marker also
names the correct kind. When a name such as `TOKEN=` is the better clue, it may say "Secret value" instead.

| Secret | Caught | Right label |
|---|---|---|
| AWS access key | 6 of 6 | 6 of 6 |
| GitHub token | 12 of 12 | 12 of 12 |
| GitLab token | 6 of 6 | 6 of 6 |
| Slack token | 6 of 6 | 6 of 6 |
| Stripe secret key | 6 of 6 | 6 of 6 |
| OpenAI API key | 6 of 6 | 6 of 6 |
| Anthropic API key | 6 of 6 | 6 of 6 |
| Google API key | 6 of 6 | 6 of 6 |
| npm token | 6 of 6 | 6 of 6 |
| JSON Web Token | 6 of 6 | 6 of 6 |
| AWS secret key | 3 of 3 | 3 of 3 |
| Slack webhook URL | 2 of 2 | 2 of 2 |
| Private key | 3 of 3 | 3 of 3 |
| Database password | 5 of 5 | 5 of 5 |
| Password in a URL | 2 of 2 | 2 of 2 |
| Secret value | 5 of 5 | 5 of 5 |

## Harmless text

| Looks like a secret | Left alone |
|---|---|
| Git commit | Yes |
| UUID | Yes |
| npm integrity hash | Yes |
| Docker image digest | Yes |
| Inline image | Yes |
| Stack trace path | Yes |
| URL without a password | Yes |
| URL with a port and @ | Yes |
| Version numbers | Yes |
| Placeholder value | Yes |
| Variable reference | Yes |
| Masked by CI | Yes |
| Empty value | Yes |
| Parser error | Yes |
| AI usage count | Yes |
| Source code | Yes |
| Path to a secret file | Yes |
| Password already hidden | Yes |

## What it misses

| Case | Missed | What to do |
|---|---|---|
| A random value with nothing naming it | Yes | Remove it by hand in the composer, or pipe from a terminal where the value is in an environment variable |
| A password under 8 characters | Yes | `--also 'hunter\d'` |
| A secret split over two lines by the program | Yes | Turn off line wrapping in the program that prints it |
| Names, emails and hostnames | Yes | Remove them by hand: they are private, but not secrets |

## Speed

Median of 7 runs on 1 MB of text, the largest log Snipbin accepts. Node 26.14.0, Intel(R) Core(TM) i7-10875H CPU @ 2.30GHz.

| Log | Time |
|---|---|
| Ordinary coloured log | 111 ms |
| A secret on every tenth line | 136 ms |
| One 1 MB line | 21 ms |
