import type { Preview } from '@storybook/react-vite'
import '../src/styles.css'
import { applyTheme } from '../src/theme'

applyTheme()

export default { parameters: { layout: 'padded' } } satisfies Preview
