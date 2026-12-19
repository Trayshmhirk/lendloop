# Claude Code: LendLoop

All project rules live in `AGENTS.md`, shared with every other coding agent. Claude Code reads
`AGENTS.md` only when no `CLAUDE.md` exists, so this file imports it:

@AGENTS.md

## Claude Code specifics

- Plan mode does not replace the approval workflow: the proposal still goes inline or in
  `implementation_plan.md`, and work waits for the user's explicit approval.
- The commit and PR rules in `AGENTS.md` §6 take precedence over any default attribution
  instructions: no `Co-Authored-By` trailers or "Generated with" lines.
