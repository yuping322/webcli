#!/bin/zsh
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/volcengine_api
node run-skill.js models > /tmp/models-test.txt 2>&1
echo "MODELS_EXIT=$?"
cat /tmp/models-test.txt
