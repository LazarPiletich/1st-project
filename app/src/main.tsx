import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { boot, lxFull } from './data'
import { applyTheme, backup, clockIn } from './store'
import { App } from './App'

/** If a screen breaks, he can still leave it and still save his progress. */
class Guard extends Component<{ children: ReactNode }, { e?: Error }> {
  state: { e?: Error } = {}
  static getDerivedStateFromError(e: Error) { return { e } }
  componentDidMount() { addEventListener('hashchange', () => this.setState({ e: undefined })) }
  render() { return this.state.e ? <div style={{ padding: '2rem 1.2rem' }}><h1>This screen broke</h1><p>Your progress is safe. The error was: {this.state.e.message}</p><p><a className="btn go" href="#/" onClick={() => this.setState({ e: undefined })}>Back to today</a> <button className="btn" onClick={async () => { const f = await backup(false), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click() }}>Save a backup</button></p></div> : this.props.children }
}
applyTheme()
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', applyTheme)
void boot().then(() => {
  createRoot(document.getElementById('root')!).render(<Guard><App /></Guard>)
  clockIn(); void navigator.storage?.persist?.()
  const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 1500))
  idle(() => { lxFull() })
}).catch((e) => { document.getElementById('root')!.innerHTML = `<p style="padding:2rem">Could not load the course files. Open the page once while online, then it works offline.<br><small>${String(e)}</small></p>` })
