// Disaster type tree with its three traversals.
import { useState } from 'react'
import type { PageProps } from '../pages/PageProps'
import { kindNames } from './icons'
import type { DisasterNode, Incident } from '../engine/types'
import { useSteps } from '../utils/useSteps'
import StepControls from './StepControls'

const orders = [
  { id: 'PRE', name: 'Pre-order' },
  { id: 'POST', name: 'Post-order' },
  { id: 'LEVEL', name: 'Level-order' },
]

/** Counts incidents recursively. */
function countIncidents(node: DisasterNode, incidents: Incident[]): number {
  if (node.children.length === 0) return incidents.filter((item) => item.type === node.name).length
  return node.children.reduce((sum, child) => sum + countIncidents(child, incidents), 0)
}

function Branch({ node, incidents, visited }: {
  node: DisasterNode; incidents: Incident[]; visited: string[]
}) {
  const count = countIncidents(node, incidents)
  const visitNumber = visited.indexOf(node.name) + 1
  return (
    <li>
      <div className={visitNumber > 0 ? 'branch visited' : 'branch'}>
        {visitNumber > 0 && <span className="branch-step">{visitNumber}</span>}
        <b>{node.name}</b>
        {node.children.length === 0 && <span className="muted">{kindNames[node.responder]}</span>}
        {count > 0 && <span className="branch-count">{count} incident{count > 1 ? 's' : ''}</span>}
      </div>
      {node.children.length > 0 && (
        <ul>
          {node.children.map((child) => (
            <Branch key={child.name} node={child} incidents={incidents} visited={visited} />
          ))}
        </ul>
      )}
    </li>
  )
}

export default function DisasterTreeView({ state, ask }: PageProps) {
  // A new object on each click restarts the animation
  const [traversal, setTraversal] = useState<{ order: string; names: string[] } | null>(null)
  const steps = useSteps(traversal?.names.length ?? 0, traversal)

  return (
    <>
      <div className="toolbar">
        <div className="sort" role="group" aria-label="Traversal">
          {orders.map(({ id, name }) => (
            <button
              key={id}
              className="button small"
              aria-pressed={traversal?.order === id}
              onClick={() => setTraversal({ order: id, names: ask<string[]>('TRAVERSE', id).data })}
            >
              {name}
            </button>
          ))}
        </div>
        {traversal && <StepControls steps={steps} label="Nodes visited" />}
      </div>
      <ul className="disaster-tree">
        <Branch
          node={state.tree}
          incidents={state.incidents}
          visited={traversal?.names.slice(0, steps.step) ?? []}
        />
      </ul>
    </>
  )
}
