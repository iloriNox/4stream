#!/usr/bin/env bash
NAME=${1:-test}
sudo -n node -p "const c = require('/etc/streamhub/config.json');
'$NAME' === 'srt' ? c.srt.passphrase : c.channels.find((x) => x.name === '$NAME').key"
