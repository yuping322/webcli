import os

cwd = '/Users/yuping/Downloads/git/newwebcli/webcli-final'

cmd = 'cd ' + cwd + ' && git log --oneline -20 -- node_api/common_auth/auth-manager.js > /tmp/auth_manager_commits.log 2>&1'
ret = os.system(cmd)
print("Return code:", ret)
print("Done")
