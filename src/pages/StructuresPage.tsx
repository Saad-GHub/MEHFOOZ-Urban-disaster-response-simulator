// Shows the contents of each C++ data structure.
import { useState, type ReactNode } from 'react'
import type { PageProps } from './PageProps'
import type { RepairData, SearchData, State } from '../engine/types'
import { BinaryTree, fromAvl, fromHeap } from '../components/BinaryTree'
import DisasterTreeView from '../components/DisasterTreeView'

/** Linked nodes ending in NULL, used for the list and the queue. */
function Chain({ items, firstLabel, lastLabel }: {
  items: { key: number; title: string; text: string }[]
  firstLabel: string
  lastLabel?: string
}) {
  return (
    <ol className="chain">
      {items.map((item, index) => (
        <li key={item.key}>
          <span className="pointer">
            {[index === 0 && firstLabel, index === items.length - 1 && lastLabel].filter(Boolean).join(', ')}
          </span>
          <div className="node">
            <span><b>{item.title}</b><small>{item.text}</small></span>
            <i>next</i>
          </div>
        </li>
      ))}
      <li className="null">{items.length === 0 && `${firstLabel} → `}NULL</li>
    </ol>
  )
}

function StackView({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="stack-view">
      <h4>{title}</h4>
      {items.length === 0 ? <p className="empty">This stack is empty.</p> : (
        <ol>
          {items.map((text, index) => (
            <li key={items.length - index}>{index === 0 && <span className="pointer">top</span>}{text}</li>
          ))}
        </ol>
      )}
    </div>
  )
}

function AvlView({ state, ask }: PageProps) {
  const [id, setId] = useState('')
  const search = /^\d+$/.test(id) ? ask<SearchData>('SEARCH', id) : null
  return (
    <>
      <label className="field inline">
        Find an ID
        <input inputMode="numeric" value={id} onChange={(event) => setId(event.target.value.trim())} />
        {search && state.avl && (
          <span className="muted">
            {search.ok ? 'Found' : 'Not found'} after {search.data.treePath.length} of {state.incidents.length} nodes
          </span>
        )}
      </label>
      <BinaryTree
        root={fromAvl(state.avl)}
        highlighted={search?.data.treePath ?? []}
        emptyText="The tree is empty. Report an incident to add its first node."
      />
    </>
  )
}

function AdjacencyList({ state }: { state: State }) {
  return (
    <ul className="adjacency">
      {state.locations.map((place) => (
        <li key={place.id}>
          <b>{place.name}</b>
          <span>
            {place.edges.map((edge) => {
              const road = state.roads[edge.road]
              return (
                <span key={edge.road} className={road.blocked ? 'edge blocked' : 'edge'}>
                  {state.locations[edge.to].name} <small>{road.blocked ? 'blocked' : `${road.km} km`}</small>
                </span>
              )
            })}
          </span>
        </li>
      ))}
    </ul>
  )
}

function HashView({ state, ask }: PageProps) {
  const [name, setName] = useState('')
  const found = name.trim() ? ask<{ place: number; bucket: number; steps: number }>('FIND', name.trim()) : null
  return (
    <>
      <label className="field inline">
        Find a place
        <input list="hash-names" value={name} onChange={(event) => setName(event.target.value)} style={{ width: '14rem' }} />
        <datalist id="hash-names">{state.locations.map((place) => <option key={place.id} value={place.name} />)}</datalist>
        {found && (
          <span className="muted">
            Bucket {found.data.bucket}: {found.ok ? `found after ${found.data.steps} of ${state.hash[found.data.bucket].length} nodes` : 'not found'}
          </span>
        )}
      </label>
      <ol className="buckets" start={0}>
        {state.hash.map((chain, index) => (
          <li key={index} className={found?.data.bucket === index ? 'chosen' : ''}>
            <span className="bucket-index">{index}</span>
            {chain.map((place, position) => (
              <span
                key={place}
                className={found?.ok && found.data.place === place ? 'bucket-node hit'
                  : found?.data.bucket === index && position < found.data.steps ? 'bucket-node checked' : 'bucket-node'}
              >
                {state.locations[place].name}
              </span>
            ))}
            <span className="bucket-null">NULL</span>
          </li>
        ))}
      </ol>
    </>
  )
}

const groupColours = ['#3fb6a8', '#f2a541', '#e05a7a', '#6c8cff', '#9bd15b', '#c47dff', '#ff7b54', '#4cc3ff']

function UnionFindView({ state, ask }: PageProps) {
  const plan = ask<RepairData>('REPAIR').data
  const leaders = [...new Set(plan.group)]
  return (
    <>
      <p className="union-summary">
        {plan.partsBefore === 1
          ? 'Every place is joined to every other place. Block a few roads on the map to split the city.'
          : <>The open roads split the city into <b>{plan.partsBefore} groups</b>. Kruskal repairs
            {' '}<b>{plan.roads.length} road{plan.roads.length === 1 ? '' : 's'} ({plan.km} km)</b> to join them:
            {' '}{plan.roads.map((id) => `${state.locations[state.roads[id].from].name} – ${state.locations[state.roads[id].to].name}`).join(', ')}.</>}
      </p>
      <div className="groups">
        {leaders.map((leader, index) => (
          <div key={leader} className="group" style={{ '--fill': groupColours[index % groupColours.length] } as React.CSSProperties}>
            <h4>Leader: {state.locations[leader].name}</h4>
            <ul>
              {plan.group.map((group, place) => group === leader && (
                <li key={place} className={place === leader ? 'leader' : ''}>{state.locations[place].name}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  )
}

interface Structure {
  name: string
  file: string
  use: string
  cost: string
  draw: (props: PageProps) => ReactNode
}

const structures: Structure[] = [
  {
    name: 'Linked list',
    file: 'IncidentList.h',
    use: 'Stores every incident record. Sorting uses merge sort, which only changes the next pointers.',
    cost: 'Search O(n), insert and delete O(n), sort O(n log n)',
    draw: ({ state }) => (
      <Chain
        firstLabel="head"
        items={state.incidents.map((item) => ({ key: item.id, title: `#${item.id}`, text: item.type }))}
      />
    ),
  },
  {
    name: 'Queue',
    file: 'Queue.h, ResponseQueue.h',
    use: 'Holds response requests. The oldest request leaves from the front. BFS uses the same queue class.',
    cost: 'Enqueue O(1), dequeue O(1)',
    draw: ({ state }) => (
      <Chain
        firstLabel="front"
        lastLabel="rear"
        items={state.queue.map((id) => ({
          key: id,
          title: `#${id}`,
          text: state.incidents.find((item) => item.id === id)!.type,
        }))}
      />
    ),
  },
  {
    name: 'Stack',
    file: 'Stack.h, ActionStack.h',
    use: 'Undo pops the newest action and pushes it on the redo stack. Only the last 20 actions are kept. DFS uses the same stack class.',
    cost: 'Push O(1), pop O(1)',
    draw: ({ state }) => (
      <div className="stacks">
        <StackView title="Undo stack" items={state.undo} />
        <StackView title="Redo stack" items={state.redo} />
      </div>
    ),
  },
  {
    name: 'Priority queue',
    file: 'PriorityQueue.h',
    use: 'A max heap of waiting requests. The most urgent one is always at the root. Dijkstra uses the same class to pick the nearest place.',
    cost: 'Insert O(log n), remove highest O(log n)',
    draw: ({ state }) => (
      <>
        <BinaryTree root={fromHeap(state)} emptyText="The heap is empty. Request help for an incident to fill it." />
        {state.heap.length > 0 && (
          <div className="heap-array">
            <h4>The same heap as an array</h4>
            <ol start={0}>
              {state.heap.map((id, index) => <li key={id}><small>{index}</small>#{id}</li>)}
            </ol>
          </div>
        )}
      </>
    ),
  },
  {
    name: 'AVL tree',
    file: 'AVLTree.h',
    use: 'A balanced search tree from incident ID to its list node, so finding a record does not walk the whole list. The small number is the balance factor.',
    cost: 'Search, insert and delete O(log n)',
    draw: (props) => <AvlView {...props} />,
  },
  {
    name: 'General tree',
    file: 'DisasterTree.h',
    use: 'Groups disaster types. The leaves are the types you can report, and each one knows which station should respond.',
    cost: 'Every traversal O(n)',
    draw: (props) => <DisasterTreeView {...props} />,
  },
  {
    name: 'Graph',
    file: 'CityGraph.h, CityGraph.cpp',
    use: 'The city. Each place keeps a linked list of its roads. BFS, DFS and Dijkstra skip blocked roads.',
    cost: 'BFS and DFS O(V + E), Dijkstra O(E log E)',
    draw: ({ state }) => <AdjacencyList state={state} />,
  },
  {
    name: 'Hash table',
    file: 'HashTable.h',
    use: 'Finds a place by its name. The djb2 hash picks one of 31 buckets, and places that land in the same bucket share a linked list (separate chaining). Used by the place search on the map.',
    cost: 'Search and insert O(1) on average, O(n) in the worst case',
    draw: (props) => <HashView {...props} />,
  },
  {
    name: 'Union-Find',
    file: 'UnionFind.h, CityGraph.cpp',
    use: 'Keeps groups of places that are joined by open roads. Kruskal sorts the roads by repair cost and keeps a road only if Union-Find says its two ends are in different groups. Uses path compression and union by rank.',
    cost: 'Find and union almost O(1), Kruskal O(E log E)',
    draw: (props) => <UnionFindView {...props} />,
  },
]

export default function StructuresPage(props: PageProps) {
  const [chosen, setChosen] = useState(0)
  const { name, file, use, cost, draw } = structures[chosen]

  return (
    <div className="structures">
      <nav aria-label="Data structures">
        {structures.map((structure, index) => (
          <button
            key={structure.name}
            aria-current={index === chosen ? 'true' : undefined}
            onClick={() => setChosen(index)}
          >
            {structure.name}
          </button>
        ))}
      </nav>
      <section className="structure">
        <h2>{name}</h2>
        <p>{use}</p>
        <dl>
          <div><dt>Cost</dt><dd>{cost}</dd></div>
          <div><dt>Code</dt><dd><code>{file}</code></dd></div>
        </dl>
        <div className="structure-drawing" key={name}>{draw(props)}</div>
      </section>
    </div>
  )
}
