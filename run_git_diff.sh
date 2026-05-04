#!/bin/bash
cd /Users/yuping/Downloads/git/newwebcli/webcli-final
git diff 2b6aa61f..HEAD -- node_api/common_auth/ > /tmp/common_auth_diff.log 2>&1
echo "done"
