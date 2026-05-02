#!/bin/zsh
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/volcengine_api
node run-skill.js account > /tmp/account-test.txt 2>&1
EXIT_CODE=$?
echo "EXIT_CODE=$EXIT_CODE"
cat /tmp/account-test.txt
