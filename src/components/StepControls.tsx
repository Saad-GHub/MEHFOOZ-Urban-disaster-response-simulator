import { Pause, Play } from 'lucide-react'
import type { Steps } from '../utils/useSteps'

/** Play button and slider for step-by-step animations. */
export default function StepControls({ steps, label }: { steps: Steps; label: string }) {
  return (
    <div className="steps">
      <button aria-label={steps.playing ? 'Pause' : 'Play'} onClick={steps.toggle}>
        {steps.playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <input
        type="range"
        min={0}
        max={steps.total}
        value={steps.step}
        aria-label={label}
        onChange={(event) => steps.goTo(Number(event.target.value))}
      />
      <span>{label}: {steps.step} of {steps.total}</span>
    </div>
  )
}
