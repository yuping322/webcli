import os

cwd = '/Users/yuping/Downloads/git/newwebcli/webcli-final'

files = [
    'node_api/common_auth/login.js',
    'node_api/common_auth/browser-login.js',
    'node_api/common_auth/sites/joinquant.js'
]

for f in files:
    out = '/tmp/git_log_' + f.replace('/', '_') + '.log'
    cmd = f'cd {cwd} && git log --oneline -20 -- {f} > {out} 2>&1'
    ret = os.system(cmd)
    print(f"{f}: ret={ret}")

print("All done")
