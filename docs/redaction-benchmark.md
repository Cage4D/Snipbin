# Redaction benchmark

Rules version 1.3.0. Made by `pnpm bench:redact`, which you can run yourself. Every secret here is fake and
built at runtime, so none is in this repository.

- **Caught:** 164 of 164 samples
- **Harmless text left alone:** 32 of 32

These samples were written by hand to cover each format in the places it turns up in logs. They show what the rules
do; they are not a random sample of real logs, so don't read the first number as a real-world catch rate.
The [blind tests](#blind-tests) below are a better guide to what gets missed.

## Secrets

Single tokens are each tried in a sentence, as NAME=value, in JSON, in a URL, split by a colour code, with Windows line ends. "Right label" counts samples where the marker also
names the correct kind. When a name such as `TOKEN=` is the better clue, it may say "Secret value" instead.

| Secret | Caught | Right label |
|---|---|---|
| AWS access key | 6 of 6 | 6 of 6 |
| GitHub token | 12 of 12 | 12 of 12 |
| GitLab token | 6 of 6 | 6 of 6 |
| Slack token | 12 of 12 | 12 of 12 |
| Stripe secret key | 6 of 6 | 6 of 6 |
| OpenAI API key | 6 of 6 | 6 of 6 |
| Anthropic API key | 6 of 6 | 6 of 6 |
| Google API key | 6 of 6 | 6 of 6 |
| npm token | 6 of 6 | 6 of 6 |
| PyPI token | 6 of 6 | 6 of 6 |
| Docker Hub token | 6 of 6 | 6 of 6 |
| Linear API key | 6 of 6 | 6 of 6 |
| Notion token | 6 of 6 | 6 of 6 |
| Figma token | 6 of 6 | 6 of 6 |
| Postman API key | 6 of 6 | 6 of 6 |
| DigitalOcean token | 6 of 6 | 6 of 6 |
| Telegram bot token | 6 of 6 | 6 of 6 |
| JSON Web Token | 6 of 6 | 6 of 6 |
| AWS secret key | 3 of 3 | 3 of 3 |
| Slack webhook URL | 2 of 2 | 2 of 2 |
| Private key | 3 of 3 | 3 of 3 |
| Discord webhook URL | 2 of 2 | 2 of 2 |
| Azure storage key | 1 of 1 | 1 of 1 |
| Authorization header | 4 of 4 | 4 of 4 |
| Azure URL signature | 2 of 2 | 2 of 2 |
| Docker login | 1 of 1 | 1 of 1 |
| Password in a .netrc file | 2 of 2 | 2 of 2 |
| Session cookie | 2 of 2 | 2 of 2 |
| Password in a curl command | 2 of 2 | 2 of 2 |
| Keystore password | 2 of 2 | 2 of 2 |
| Wallet seed phrase | 2 of 2 | 2 of 2 |
| Database password | 5 of 5 | 5 of 5 |
| Password in a URL | 3 of 3 | 3 of 3 |
| Secret value | 8 of 8 | 8 of 8 |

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
| Sentence about a header | Yes |
| Request trace id | Yes |
| Ordinary cookie | Yes |
| curl with variables | Yes |
| Container user | Yes |
| Long package name | Yes |
| Windows path in JSON | Yes |
| Password already hidden | Yes |
| Password masked by CI | Yes |
| Name of a header | Yes |
| Cache key | Yes |
| Database key name | Yes |
| Compiler option | Yes |
| Definition of a mnemonic | Yes |
| Setting about passwords | Yes |

## What it misses

| Case | Missed | What to do |
|---|---|---|
| A random value with nothing naming it | Yes | Remove it by hand in the composer, or pipe from a terminal where the value is in an environment variable |
| A password under 8 characters | Yes | `--also 'hunter\d'` |
| A password after `mysql -p` | Yes | Put it in an environment variable with a name like `DB_PASSWORD`, so the command can look for its value |
| A password after `ldapsearch -w`, or after a space in most commands | Yes | The same, or `--also='-w \S+'` |
| A function argument in a stack trace | Yes | Remove it by hand in the composer, or keep it in an environment variable |
| A value on the line after its name, as in a YAML block | Yes | Remove it by hand in the composer, or keep it in an environment variable |
| A second copy of a password that could be an ordinary word | Yes | Remove it by hand in the composer |
| A session id outside a Cookie header | Yes | `--also 'session_id=\S+'` |
| A secret split over two lines by the program | Yes | Turn off line wrapping in the program that prints it |
| Names, emails and hostnames | Yes | Remove them by hand: they are private, but not secrets |

## Blind tests

The samples above were written together with the rules, so they can't show what the rules overlook. Gemini, another AI
model, wrote three further sets of logs with fake secrets. The rules hadn't been adjusted to any set when it was scored.
For the second set, the expected results were saved before the command was first run.

| | First test | Second test |
|---|---|---|
| Version | `snipbin` 0.1.0, rules 1.0.0 | `snipbin` 0.2.0, rules 1.1.0 |
| Fake secrets caught | 55 of 64 | **120 of 148**, in 65 logs |
| Harmless logs left alone | 45 of 45 | **61 of 65** |
| Secrets caught in output from real tools | 6 of 6 | **11 of 12**, in 5 logs |
| Environment variable values caught | not scored | **9 of 12** |

The rules were then improved with both sets of logs. After fixing what the tests found, so no longer blind, rules 1.3.0
catch all 64 secrets in the first set and 136 of 148 in the second (137 with the correction below), and leave all the harmless logs alone.

We ran the second set again with a separate script and got the same scores. Reading the output showed three places where
the scores above are a little off:

- One of the 28 misses was a private key that had been removed completely. Counting it gives 121 of 148.
- Two of the 12 secrets in real tool output were never printed by the tool, so there was nothing to catch. Without them
  it's 9 of 10.
- One of the four false alarms changed nothing. The command only reported markers that were already in the log.

What version 0.2.0 missed in the second test:

- **Values with nothing naming them:** 4, such as a password in a Python list or in a PHP stack trace.
- **Passwords after a command option:** 4, from `mysql -p…`, `ldapsearch -w` and `jarsigner`. A `.netrc` file, which also
  puts a space before the password, makes 5.
- **Service keys with no name beside them, or one the rules don't know:** 8, from Slack (`xapp-`), Linear, Notion, Figma, Postman,
  DigitalOcean, LaunchDarkly and Algolia.
- **Passwords under 8 characters:** 4, one of them the value of an environment variable.
- **Secrets split over two lines:** 2, a wrapped token and a YAML block.
- **Other places:** an Azure signature in a URL, a Docker `auth` value, `ansible_ssh_pass`, a wallet seed phrase, a URL
  whose username is an email address, and a Bearer token in JSON under the name `authHeader`.
- **Environment variables named `SIGNING_KEY` and `ENCRYPTION_KEY`:** their values stayed in the log.

It also removed harmless text from three logs, which newer rules leave alone: a password that was already `[MASKED]`, the header name in
`API_KEY_HEADER=`, and settings such as `PASSWORD_ALGORITHM=argon2id`.

The second test has limits too. It ran in the same conversation as Gemini's earlier audit, so Gemini remembered the
source of version 0.1.0 when it wrote these logs. It didn't look at 0.2.0 first. The logs are short, and their mix of secrets was chosen for variety, so don't read the score as a catch rate for real logs.

### New logs for version 0.4.0

Gemini then wrote a third set. The scoring script was finished before the logs existed, the published `snipbin` 0.4.0
(rules 1.3.0) was scored once, and no rule was changed afterwards.

| | Version 0.4.0 |
|---|---|
| Fake secrets caught | **135 of 145**, in 60 logs |
| Harmless logs left alone | **60 of 60** |
| Environment variable values caught | **12 of 12** |

This test wasn't fully blind. Gemini wrote the logs in the same conversation as its earlier tests, so it remembered the
source of 0.1.0 and what 0.2.0 missed. Many of the logs repeat those kinds of secret, which had been fixed since, so the
score may be flattering. It has no output from real tools.

The 10 misses:

- **Passwords under 8 characters:** 2.
- **Values with nothing naming them:** 3, one of them a password in a PHP stack trace.
- **Passwords after a command option:** 2, from `mysql -p…` and `ldapsearch -w`.
- **A secret in a YAML block:** 1.
- **Service keys under a name the rules don't know:** 2, a New Relic key named `new_relic` and a Twilio key named
  `twilio_key`.

## Speed

Median of 7 runs on 1 MB of text, the largest log Snipbin accepts. Node 26.14.0, Intel(R) Core(TM) i7-10875H CPU @ 2.30GHz.

| Log | Time |
|---|---|
| Ordinary coloured log | 125 ms |
| A secret on every tenth line | 313 ms |
| One 1 MB line | 28 ms |
