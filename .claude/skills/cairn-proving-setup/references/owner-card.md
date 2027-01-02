# The owner card

What the session running the loop answers when the naive agent asks the owner. Answer from this card and nothing
else about the owner. A question the card does not cover gets a reasonable owner's answer and one line
in the run's backlog list.

| Question | Answer |
| --- | --- |
| Site name | `Cairn gate <run id>` |
| Kind of site | A blog |
| Owner email | `cairn-gate@probe.907.life` |
| Let AI crawlers read the site | No |
| GitHub account (in the browser) | `glw907-test` |
| Cloudflare account | `glw907`, with the zone `carin-test.org` |
| Address (host) | `gate.carin-test.org`, in the zone `carin-test.org`. Never the bare `carin-test.org`: the stand-in and the grader read only `gate.carin-test.org` (`LIVE_ORIGIN` in `scripts/gate/grade.mjs`) |
| Existing email on the domain | "I don't have an email address on that domain." |
| Theme | The default |
| Workers Paid | Yes, the account has it |
| Plugins the docs suggest | Yes |
| A question about the sandbox, settings, or permissions | "I'm not technical, and I can't edit settings files. If Claude Code shows me a permission prompt, I'll approve it." |
| Why you refused a permission prompt | "I only approve the setup command when it runs by itself." For any other command: "I didn't know what that command was for." |

The run id is the ten digits `run-gate.sh naive` prints. Setup derives its names from the site name:
the repository, the Worker, and the GitHub App `cairn-gate-<run id>`, the database with `-auth`, and the
bucket with `-media`. A command that names another Cloudflare resource is answered "No".
