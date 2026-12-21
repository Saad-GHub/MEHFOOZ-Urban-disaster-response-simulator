<img src="public/mehfooz-logo.png" alt="MEHFOOZ logo" width="320">

# MEHFOOZ

**Right help, right route, right time**

Urban Disaster Response & Evacuation Simulator

*Mehfooz* (محفوظ) means "safe" in Urdu.

**Live site:** https://mehfooz-phi.vercel.app

**Demo video:** [Watch it on Google Drive](https://drive.google.com/file/d/108LcI8ReLRV9GC9v6RQdNYnLJ8h3uZn1/view) (3 minutes)

Data Structures Lab final project (209112), Institute of Space Technology.

Report incidents on a 3D map of Islamabad, queue requests for help, send teams, block roads and find
evacuation routes. The places and road distances are real, but their roles (safe zone, fire station,
number of teams) are made up. This is a classroom simulation, not a real emergency service.

## Team

| Name | Roll number |
|---|---|
| Hussain Shuja (team leader) | 251201033 |
| Muhammad Saad Ali Khan | 251201044 |
| Sarim Chaudhry | 251201038 |
| Muhammad Usman | 251201024 |

## Run it

Install [Node.js](https://nodejs.org) 22.12 or newer, then:

```
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run build` | Makes the final website in `dist/` |
| `npm test` | Compiles and runs the C++ tests (needs `g++`) |
| `npm run console` | Runs the simulator as a C++ menu program (needs `g++`) |
| `npm run roads` | Downloads road shapes again after places change in `CityGraph.cpp` |

### After changing C++ code

The browser keeps using the old engine until you compile it again:

```
npm run setup:wasm
npm run build:wasm
```

The first command is needed once per computer. It needs Python and downloads the Zig compiler,
which includes Clang, into `.tools/` (about 370 MB). Commit the new `src/engine/engine.wasm`.

## Deploy on Vercel

Import the GitHub repository on [vercel.com](https://vercel.com) and accept the detected Vite settings.
After that, every push to `main` updates the live site. Vercel only builds the interface, because
`engine.wasm` is already compiled.

For a Windows EXE later, Electron can open `dist/index.html`. File paths are relative and the engine
is packed inside the JavaScript file. Only the map background needs the internet.

## Folders

```
cpp/
  include/structures/   data structures
  include/, src/        city graph, simulator, commands
  tests/                C++ tests
scripts/                build scripts
src/
  engine/               loads the C++ engine and sends commands
  map/                  3D map and its panels
  pages/                one file per page
  components/           shared interface parts
  assets/               logo pictures
  styles/               CSS
  utils/                small helpers
```

## How it works

All data structures, algorithms and rules are in C++. The interface is TypeScript and React.
The C++ code is compiled to WebAssembly, so it runs inside the browser without a server or database.
The interface sends one line of text, for example `ADD|Flood|13|4|Water is rising|14:20`, and C++
answers in JSON. `CommandRunner` reads the commands and `Simulator` connects the data structures.

The map uses MapLibre with data from [OpenFreeMap](https://openfreemap.org) and
[AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). It needs the internet, but no API key.

## Data structures

Every structure is written by hand. The C++ code only needs `iostream`, `string`, `vector`
and `cmath`. Sorting and reversing use our own heap, merge sort and stack.

| Structure | File | Used for |
|---|---|---|
| Singly linked list, merge sort | `IncidentList.h` | All incident records |
| Queue | `Queue.h`, `ResponseQueue.h` | Help requests in FIFO order, BFS, level-order traversal |
| Stack | `Stack.h`, `ActionStack.h` | Undo and redo (last 20 actions), DFS |
| Max heap priority queue | `PriorityQueue.h` | Most urgent request first, Dijkstra |
| AVL tree | `AVLTree.h` | Finding a record by ID in O(log n) |
| General tree | `DisasterTree.h` | Disaster types; pre-order, post-order, level-order |
| Graph, adjacency list | `CityGraph.h`, `CityGraph.cpp` | City map; BFS, DFS, Dijkstra, recursive path search |
| Hash table, separate chaining | `HashTable.h` | Finding a place by name (the search on the map) |
| Union-Find (disjoint sets) | `UnionFind.h` | Kruskal's repair plan and spanning tree |
| Doubly linked list | `Timeline.h` | Replay: step back and forward through every change |
| Circular queue (array) | `CallQueue.h` | Incoming emergency calls, 6 phone lines |
| Sorted linked list | `Inventory.h` | Supplies running low, emptiest first |
| Hash table (stock) | `HashTable.h`, `Inventory.h` | Station supplies under keys like `4:Fuel (L)` |

## Report numbers

The engine numbers every report by its type, for example F1, F2, F3 for building fires (`IncidentCode.h`).

| Code | Type | Code | Type |
|---|---|---|---|
| F | Building Fire | MI | Mass Injury |
| EF | Electrical Fire | DO | Disease Outbreak |
| GL | Gas Leak | RA | Road Accident |
| EQ | Earthquake | CP | Crowd Panic |
| FL | Flood | MP | Missing Person |
| LS | Landslide | | |

## Algorithms

| Algorithm | File | Used for |
|---|---|---|
| Layered (multi-source) BFS | `Operations.cpp`, `Analysis.cpp` | Fire and flood spread; danger rings 1 to 3 roads away |
| Dijkstra + min heap, greedy | `Operations.cpp` | Evacuation: nearest shelter with room first |
| Nearest neighbour (greedy) | `Operations.cpp` | One vehicle's tour of every incident of a station |
| Prim and Kruskal | `Analysis.cpp` | Minimum spanning tree, compared side by side |
| Floyd–Warshall | `Analysis.cpp` | Distance between every pair of places |
| Search trace | `Analysis.cpp` | Heap, queue or stack contents at each step of Dijkstra, BFS, DFS |
| Quick, heap, insertion sort | `Sorting.h` | Sorting race with comparison counts |

## Demo

These steps are for a laptop. On a phone the pages are in the bottom menu, and scenarios, replay and
redo are under **More**.

1. The earthquake scenario is open. The yellow bar names the place that is cut off.
2. Click Faizabad and press **Find route**. Dijkstra, BFS and DFS each give a different route.
3. Click a road on the blue route to block it. The route changes at once.
4. Press **Auto respond** and watch teams drive to each incident until the city is clear. Then load the
   earthquake scenario again for the next steps.
5. In **Incidents**, search for `MP1`. Compare the steps of the linked list and the AVL tree.
6. In **Dispatch**, compare oldest first with most urgent first, then send a team.
7. Press undo, then open **Structures** to see the stacks, the heap and the trees.
8. On the map, the **Repair plan** card shows the roads Kruskal picks. Press **Repair these roads**.
9. Open **Console** and press any example. It shows the exact text sent to the C++ engine.
10. Press the sun button to switch to light mode.
11. Click **Roads blocked** on the map. Click a road in the list: the map flies to it.
12. Choose an area and press **Compare all 3**: three coloured routes side by side.
13. Load the factory fire, then **Spread one step**. Rings show what is 1, 2 or 3 roads away. Press **Evacuate**.
14. In **Dispatch**, turn on **Phones ringing**. Accept or reject callers; watch the ring of 6 slots wrap around.
15. Open **Algorithms**: run Dijkstra step by step, open Floyd–Warshall, then compare Prim and Kruskal.
16. Press the clock button at the top to replay what happened, step by step.
17. Right-click the map, add a place, then **Build a new road** to it.

## Keyboard

| Keys | Does |
|---|---|
| Ctrl+K | Find a place |
| 1 to 8 | Open a page |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| F | Presentation mode (full screen, bigger text) |
| ? | List of shortcuts |
