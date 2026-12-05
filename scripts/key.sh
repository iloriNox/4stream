#!/usr/bin/env bash
sudo -n node -p "require('/etc/streamhub/config.json').channels.find((c) => c.name === '${1:-test}').key"
