import os

cwd = '/Users/yuping/Downloads/git/newwebcli/webcli-final'

os.system('cd ' + cwd + ' && git diff 2b6aa61f..HEAD -- node_api/common_auth/ > /tmp/common_auth_diff.log 2>&1')
print("Diff written to /tmp/common_auth_diff.log")
