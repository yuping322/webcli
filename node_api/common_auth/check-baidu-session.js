const fs = require('fs');
const session = JSON.parse(fs.readFileSync('/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/baidu.json', 'utf8'));
const cookies = session.cookies || [];
console.log('Cookie names:', cookies.map(c => c.name).join(', '));
console.log('Has BDUSS:', cookies.some(c => c.name === 'BDUSS'));
console.log('Has osfuid:', cookies.some(c => c.name === 'osfuid'));
console.log('Has XFI:', cookies.some(c => c.name === 'XFI'));
console.log('Login message:', session.login?.message);
console.log('Timestamp:', new Date(session.timestamp).toLocaleString());
