import os

cwd = '/Users/yuping/Downloads/git/newwebcli/webcli-final'

cmd = 'cd ' + cwd + ' && git log --oneline -20 -- node_api/common_auth/auth-manager.js > /tmp/authmgr2.log 2>&1'
ret = os.system(cmd)
print("ret:", ret)
