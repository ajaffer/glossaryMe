import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SidePanel } from '@/ui/sidepanel/SidePanel'
import '@/ui/styles.css'

// Full-page surface (glossary.html) reusing the side-panel UI, centered in a phone-width column. This is the
// only glossary view available where no sidebar exists — notably mobile browsers (Firefox Android / Safari
// iOS support extensions but expose no sidebar API).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="page">
      <SidePanel />
    </div>
  </StrictMode>,
)
