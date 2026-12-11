import { asRule }    from '../../testing/testing'
import { tester }    from '../../testing/testing'
import { appStyles } from './app-styles'

const FOLDER = '/repo/src/contexts'

const APP = `${FOLDER}/sales/app`

const options = [{ folder: FOLDER }]

const at = (code: string, filename = `${APP}/app.tsx`) => ({ code, filename, options })

tester.run('app-styles', asRule(appStyles), {
  valid: [
    at('const page = <Button onClick={send}>Send</Button>'),
    at('const page = <View direction="row" gap={2} padding={4}>{children}</View>'),
    at("const page = <Button attributes={{ 'aria-label': 'Send' }}>Send</Button>"),
    at("import 'reshaped/themes/slate/theme.css'", `${APP}/main.tsx`),
    at("const own = <div className='toolbar'>{children}</div>", `${APP}/components/ui/toolbar/toolbar.tsx`),
    at("import './toolbar.css'", `${APP}/components/ui/toolbar/toolbar.tsx`),
    at("import { cn } from 'cn'", `${APP}/components/ui/toolbar/toolbar.tsx`),
    at("const server = <div className='x' />", `${FOLDER}/sales/emails/welcome.tsx`),
  ],
  invalid: [
    { ...at("const page = <Button className='wide'>Send</Button>"), errors: [{ messageId: 'style', data: { context: 'sales' } }] },
    { ...at("const page = <View class='wide' />"), errors: [{ messageId: 'style' }] },
    { ...at('const page = <View style={{ color: "red" }} />'), errors: [{ messageId: 'style' }] },
    { ...at('const page = <View attributes={{ style: { color: "red" } }} />'), errors: [{ messageId: 'style' }] },
    { ...at("const page = <View attributes={{ className: 'wide' }} />"), errors: [{ messageId: 'style' }] },
    { ...at("const page = <Button {...{ className: 'wide' }}>Send</Button>"), errors: [{ messageId: 'style' }] },
    { ...at("const page = <Button {...{ 'style': {} }}>Send</Button>"), errors: [{ messageId: 'style' }] },
    { ...at('const page = <style>{css}</style>'), errors: [{ messageId: 'style' }] },
    { ...at("import { cn } from 'cn'"), errors: [{ messageId: 'tools', data: { context: 'sales', path: 'cn' } }] },
    { ...at("import { cva } from 'class-variance-authority'"), errors: [{ messageId: 'tools' }] },
    { ...at("import { twMerge } from 'tailwind-merge'"), errors: [{ messageId: 'tools' }] },
    { ...at("import './app.css'"), errors: [{ messageId: 'sheet', data: { context: 'sales', path: './app.css' } }] },
    { ...at("import 'reshaped/themes/slate/theme.css'", `${APP}/pages/shell/shell.tsx`), errors: [{ messageId: 'sheet' }] },
    { ...at("const page = <Button className='wide'>Send</Button>", `${APP}/pages/orders.tsx`), errors: [{ messageId: 'style' }] },
    { ...at("const own = <View className='wide' />", `${APP}/components/blocks/form/form.tsx`), errors: [{ messageId: 'style' }] },
    { ...at("import './list-page.css'", `${APP}/components/layouts/list-page/list-page.tsx`), errors: [{ messageId: 'sheet' }] },
    { ...at("import { cn } from 'cn'", `${APP}/components/blocks/form/form.tsx`), errors: [{ messageId: 'tools' }] },
  ],
})
