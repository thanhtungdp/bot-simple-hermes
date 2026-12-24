import { spawn } from 'node:child_process'

const children = ['api', 'worker'].map((name) =>
  spawn('tsx', ['watch', '--env-file-if-exists=../../.env', `src/${name}.ts`], {
    stdio: 'inherit',
  }),
)

const stop = () => {
  for (const child of children) child.kill('SIGTERM')
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
