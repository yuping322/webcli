#!/usr/bin/env node

import { startServer as _startServer } from '../src/index.js';

export const startServer = _startServer;

const port = process.env.PORT || 8000;

startServer(parseInt(port)).catch(error => {
    console.error(' :', error);
    process.exit(1);
});
