// A program to try ctrlc.py on: it prints "ready", ends with 7 when a Ctrl+C comes, and by itself after 20 seconds.
process.on('SIGINT', () => { console.log('heard Ctrl+C'); process.exit(7); });
console.log('ready');
setTimeout(() => { console.log('no Ctrl+C came'); process.exit(0); }, 20_000);
