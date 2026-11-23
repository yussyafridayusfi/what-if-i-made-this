# Upstream source notice

`gtc.py` in this directory is an unmodified copy of:

- Repository: https://github.com/xdreizein666/getcontact-cli
- Commit inspected: `72f8b613d8168543feb1edbed9c690e9fce49439`
- Retrieved: 2026-10-21

The upstream repository did **not** contain a `LICENSE`, `COPYING`, or license
section at the inspected commit. A repository without a license is not
automatically open source: the author reserves all rights unless they grant
permission elsewhere.

This copy is included only so the local application can reuse the user's own
existing CLI installation and research workflow. Do not publish, redistribute,
or sell this directory or a build containing it without obtaining permission
from the upstream author. The MIT license at the repository root covers the
new web application code written for this project, not this upstream file.

`bridge.py` is new integration code written for this project. It imports
`gtc.py` and exposes the existing CLI functions over a line-oriented JSON
interface for the Node.js backend. It does not alter `gtc.py`.

The upstream project explicitly states that it is independent, is not
affiliated with GetContact, and should not be used for mass data collection or
terms-of-service abuse.
