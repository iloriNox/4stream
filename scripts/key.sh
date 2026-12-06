#!/usr/bin/env bash
NAME=${1:-test}
sudo -n node -p "const c = require('/etc/4stream/config.json');
const ch = (n) => c.channels.find((x) => x.name === n);
'$NAME' === 'srt' ? ch('${2:-main}').srt.passphrase : ch('$NAME').key"
