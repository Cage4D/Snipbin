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
