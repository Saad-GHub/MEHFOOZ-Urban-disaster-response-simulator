// Draws the AVL tree and the heap.
import type { AvlNode, State } from '../engine/types'

export interface DrawNode {
  id: string
  note: string
  colour?: string
  left: DrawNode | null
  right: DrawNode | null
}

export function fromAvl(node: AvlNode | null): DrawNode | null {
  if (!node) return null
  return { id: node.id, note: String(node.balance), left: fromAvl(node.left), right: fromAvl(node.right) }
}

/** In a heap array, the children of index i are 2i + 1 and 2i + 2. */
export function fromHeap(state: State, index = 0): DrawNode | null {
  if (index >= state.heap.length) return null
  const incident = state.incidents.find((item) => item.id === state.heap[index])!
  return {
    id: incident.id,
    note: incident.urgencyName,
    colour: `u${incident.urgency}`,
    left: fromHeap(state, 2 * index + 1),
    right: fromHeap(state, 2 * index + 2),
  }
}

interface Placed extends DrawNode {
  x: number
  y: number
  parent: Placed | null
}

const GAP_X = 62
const GAP_Y = 84

/** In-order traversal: position gives the column, depth gives the row. */
function placeNodes(root: DrawNode): Placed[] {
  const placed: Placed[] = []
  let column = 0
  function walk(node: DrawNode | null, depth: number, parent: Placed | null) {
    if (!node) return
    const item: Placed = { ...node, x: 0, y: depth * GAP_Y + 34, parent }
    walk(node.left, depth + 1, item)
    item.x = column++ * GAP_X + 44
    placed.push(item)
    walk(node.right, depth + 1, item)
  }
  walk(root, 0, null)
  return placed
}

interface Props {
  root: DrawNode | null
  highlighted?: string[]
  emptyText: string
}

export function BinaryTree({ root, highlighted = [], emptyText }: Props) {
  if (!root) return <p className="empty">{emptyText}</p>

  const nodes = placeNodes(root)
  const width = nodes.length * GAP_X + 30
  const height = Math.max(...nodes.map((node) => node.y)) + 50

  return (
    <div className="scroll-x">
      <svg className="binary-tree" width={width} height={height} role="img" aria-label={`Tree with ${nodes.length} nodes, root ${root.id}`}>
        {nodes.map((node) => node.parent && (
          <line key={node.id} x1={node.parent.x} y1={node.parent.y} x2={node.x} y2={node.y} />
        ))}
        {nodes.map((node) => (
          <g
            key={node.id}
            className={['tree-node', node.colour, highlighted.includes(node.id) && 'highlighted'].filter(Boolean).join(' ')}
            transform={`translate(${node.x} ${node.y})`}
          >
            <circle r="23" />
            <text y="5">{node.id}</text>
            <text className="tree-note" y="39">{node.note}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}
