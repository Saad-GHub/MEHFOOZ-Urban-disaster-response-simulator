// Tests for every data structure and the whole simulator.
#include <cstdlib>
#include <iostream>
#include <string>
#include <vector>
#include "CommandRunner.h"
#include "Sorting.h"
#include "UnionFind.h"
using namespace std;

static int passed = 0, failed = 0;

static void check(bool condition, const string& name) {
    if (condition) {
        passed++;
        cout << "  ok      " << name << "\n";
    } else {
        failed++;
        cout << "  FAILED  " << name << "\n";
    }
}

static Incident makeIncident(int id, int urgency = 3, int location = 5, const string& type = "Flood") {
    Incident incident;
    incident.id = id;
    incident.type = type;
    incident.location = location;
    incident.urgency = urgency;
    return incident;
}

static string listIds(const IncidentList& list) {
    string text;
    for (IncidentNode* node = list.getHead(); node != nullptr; node = node->next)
        text += to_string(node->data.id) + " ";
    return text;
}

static void testLinkedList() {
    IncidentList list;
    check(list.isEmpty() && !list.remove(1), "list: empty");
    list.insertAtEnd(makeIncident(3, 1));
    list.insertAtEnd(makeIncident(1, 5));
    list.insertAt(0, makeIncident(2, 5));
    list.insertAt(2, makeIncident(4, 2));
    check(listIds(list) == "2 3 4 1 ", "list: insert order");
    list.sort("id");
    check(listIds(list) == "1 2 3 4 ", "list: sort by id");
    list.sort("urgency");
    check(listIds(list) == "1 2 4 3 ", "list: sort by urgency");
    list.remove(1);
    list.remove(4);
    list.remove(3);
    check(listIds(list) == "2 " && list.size() == 1, "list: remove first, middle, last");
}

static void testQueueAndStack() {
    ResponseQueue queue;
    for (int i = 1; i <= 4; i++) queue.enqueue(i);
    queue.remove(4);
    queue.enqueue(5);   // rear must still be correct
    queue.insertAt(0, 9);
    queue.insertAt(2, 8);
    string text;
    while (!queue.isEmpty()) text += to_string(queue.dequeue()) + " ";
    check(text == "9 1 8 2 3 5 ", "queue: FIFO with insert and remove");
    queue.enqueue(7);
    check(queue.size() == 1 && queue.dequeue() == 7, "queue: reuse after empty");

    Stack<int> stack;
    for (int i = 1; i <= 3; i++) stack.push(i);
    int first = stack.pop(), second = stack.pop();
    check(first == 3 && second == 2 && stack.size() == 1, "stack: LIFO");

    ActionStack history;
    for (int i = 1; i <= 25; i++) {
        Action action;
        action.description = to_string(i);
        history.pushLimited(action);
    }
    check(history.size() == 20 && history.getTop()->data.description == "25", "history: keeps newest 20");
    while (history.size() > 1) history.pop();
    check(history.pop().description == "6", "history: forgets the oldest");
}

static void testHeap() {
    PriorityQueue heap;
    for (int i = 0; i < 200; i++) heap.insert(i, rand() % 10, i);
    for (int i = 0; i < 200; i += 3) heap.remove(i);
    HeapItem last = {0, 100, 0};
    bool sorted = true;
    int count = 0;
    while (!heap.isEmpty()) {
        HeapItem item = heap.removeHighest();
        if (item.priority > last.priority) sorted = false;
        if (item.priority == last.priority && item.order < last.order) sorted = false;
        last = item;
        count++;
    }
    check(sorted && count == 133, "heap: leaves in priority order");
}

// Returns the height, or -1000 if an AVL rule is broken.
static int checkAVL(AVLNode* node, int low, int high) {
    if (node == nullptr) return 0;
    if (node->id <= low || node->id >= high || node->record->data.id != node->id) return -1000;
    int left = checkAVL(node->left, low, node->id);
    int right = checkAVL(node->right, node->id, high);
    if (left < 0 || right < 0 || abs(left - right) > 1) return -1000;
    return node->height == 1 + (left > right ? left : right) ? node->height : -1000;
}

static void testAVL() {
    AVLTree tree;
    IncidentList list;
    vector<bool> expected(301, false);
    bool valid = true;
    for (int i = 0; i < 3000; i++) {
        int id = 1 + rand() % 300;
        if (expected[id]) {
            tree.remove(id);
            list.remove(id);
        } else {
            tree.insert(id, list.insertAtEnd(makeIncident(id)));
        }
        expected[id] = !expected[id];
        if (checkAVL(tree.getRoot(), 0, 1000) < 0) valid = false;
    }
    for (int id = 1; id <= 300; id++)
        if ((tree.find(id) != nullptr) != expected[id]) valid = false;
    check(valid, "avl: balanced and correct after 3000 random changes");
}

static void testGraph() {
    CityGraph city;
    vector<bool> safe = city.locationsOfKind(SAFE_ZONE);
    bool valid = true;
    for (int start = 0; start < (int)city.getLocations().size(); start++) {
        Route bfs = city.bfs(start, safe);
        Route dfs = city.dfs(start, safe);
        Route best = city.dijkstra(start, safe);
        vector<Route> all = city.allPaths(start, 6);
        if (!bfs.found || !dfs.found || !best.found || all.empty()) {
            valid = false;
            continue;
        }
        for (const Route& route : {bfs, dfs, best}) {
            if (route.path.front() != start || !safe[route.path.back()]) valid = false;
            if (route.path.size() < bfs.path.size() || route.km < best.km - 0.01) valid = false;
        }
        for (const Route& route : all)
            if (route.path.size() < bfs.path.size() || route.km < best.km - 0.01) valid = false;
    }
    check(valid, "graph: BFS has fewest roads, Dijkstra has least distance");
    check(city.cutOffLocations().empty(), "graph: every place is reachable at first");

    const int BLOCKED_PLACE = 18;
    for (int i = 0; i < (int)city.getRoads().size(); i++)
        if (city.getRoads()[i].from == BLOCKED_PLACE || city.getRoads()[i].to == BLOCKED_PLACE)
            city.toggleRoad(i);
    check(!city.bfs(BLOCKED_PLACE, safe).found && !city.dfs(BLOCKED_PLACE, safe).found &&
          !city.dijkstra(BLOCKED_PLACE, safe).found && city.allPaths(BLOCKED_PLACE, 6).empty(),
          "graph: blocked place has no route");
    check(city.cutOffLocations() == vector<int>(1, BLOCKED_PLACE), "graph: finds the cut off place");
}

static void testUnionFindAndRepair() {
    UnionFind sets(6);
    sets.unite(0, 1);
    sets.unite(2, 3);
    bool sameAfterJoin = sets.unite(1, 3) && sets.find(0) == sets.find(2);
    check(sameAfterJoin && !sets.unite(0, 3) && sets.groupCount() == 3, "union-find: joins groups");

    CityGraph city;
    check(city.repairPlan().roads.empty() && city.repairPlan().partsBefore == 1, "repair: nothing to fix at first");
    for (int i = 0; i < (int)city.getRoads().size(); i += 2) city.toggleRoad(i);
    RepairPlan plan = city.repairPlan();
    for (int id : plan.roads) city.toggleRoad(id);
    UnionFind check2(city.getLocations().size());
    for (const Road& road : city.getRoads())
        if (!road.blocked) check2.unite(road.from, road.to);
    check(plan.partsBefore > 1 && check2.groupCount() == 1, "repair: the plan joins the whole city");
    check(plan.roads.size() == (size_t)plan.partsBefore - 1, "repair: one road per broken piece");
}

static void testHashTable() {
    CityGraph city;
    bool all = true;
    for (int i = 0; i < (int)city.getLocations().size(); i++)
        if (city.findPlace(city.getLocations()[i].name) != i) all = false;
    check(all, "hash table: finds every place");
    check(city.findPlace("d-CHOWK") == city.findPlace("D-Chowk") && city.findPlace("Mars") == -1,
          "hash table: ignores capitals, rejects unknown");
}

static void testTree() {
    DisasterTree tree;
    vector<string> pre = tree.traverse("PRE");
    vector<string> post = tree.traverse("POST");
    vector<string> level = tree.traverse("LEVEL");
    check(pre.size() == 16 && post.size() == 16 && level.size() == 16, "tree: visits all nodes");
    check(pre[0] == "All Disasters" && pre[2] == "Earthquake", "tree: pre-order");
    check(post[0] == "Earthquake" && post.back() == "All Disasters", "tree: post-order");
    check(level[1] == "Natural" && level[4] == "Public Safety", "tree: level-order");
    check(tree.find("Flood") != nullptr && tree.find("Alien") == nullptr, "tree: find");
}

static void testSimulator() {
    Simulator simulator;
    check(!simulator.undo().ok && !simulator.dispatchNext(false).ok, "simulator: empty messages");
    check(!simulator.addIncident(makeIncident(1, 0)).ok && !simulator.addIncident(makeIncident(1, 6)).ok &&
          !simulator.addIncident(makeIncident(1, 3, 99)).ok &&
          !simulator.addIncident(makeIncident(1, 3, 5, "Natural")).ok, "simulator: rejects bad input");

    for (int id = 1; id <= 6; id++) simulator.addIncident(makeIncident(id, id == 3 ? 5 : 2));
    const int FL = makeId("Flood", 0);
    check(simulator.getIndex().find(FL + 6) != nullptr && simulator.nextId("Flood") == FL + 7, "simulator: numbers reports FL1 to FL6");
    for (int id = 1; id <= 6; id++) simulator.requestResponse(FL + id);
    check(!simulator.requestResponse(FL + 1).ok, "simulator: rejects double request");

    simulator.dispatchNext(false);
    check(simulator.getIndex().find(FL + 1)->data.status == DISPATCHED, "simulator: FIFO sends oldest");
    simulator.dispatchNext(true);
    check(simulator.getIndex().find(FL + 3)->data.status == DISPATCHED, "simulator: urgent sends critical");
    simulator.dispatchNext(false);
    simulator.dispatchNext(false);
    check(!simulator.dispatchNext(false).ok && simulator.getWaiting().size() == 2,
          "simulator: stops when all four fire teams are busy");
    simulator.resolveIncident(FL + 1);
    check(simulator.dispatchNext(false).ok, "simulator: resolving frees a team");
}

// The heap is skipped because undo may arrange the same items differently.
static string mainState(const string& json) {
    size_t incidents = json.find("\"incidents\""), heap = json.find("\"heap\"");
    size_t locations = json.find("\"locations\""), history = json.find("\"undo\"");
    return json.substr(incidents, heap - incidents) + json.substr(locations, history - locations);
}

// Random use, then undo everything and redo everything.
static void testUndoRedo() {
    bool valid = true;
    for (int round = 0; round < 200; round++) {
        CommandRunner runner;
        bool flood = round % 2 == 1;
        vector<string> states;
        states.push_back(mainState(runner.run(flood ? "SCENARIO|FLOOD" : "SCENARIO|EARTHQUAKE")));

        while (states.size() <= 20) {
            const string codes[] = {"FL", "GL", "EQ", "RA", "MI", "CP"};
            string id = codes[rand() % 6] + to_string(1 + rand() % 3);
            string commands[] = {"ADD|Flood|" + to_string(rand() % 25) + "|3|x|10:00",
                                 "UPDATE|" + id + "|Gas Leak|4|" + to_string(1 + rand() % 5) + "|y",
                                 "DELETE|" + id, "REQUEST|" + id, "DISPATCH|FIFO", "DISPATCH|URGENT",
                                 "RESOLVE|" + id, "ROAD|" + to_string(rand() % 35)};
            string answer = runner.run(commands[rand() % 8]);
            if (answer.find("{\"ok\":true") == 0) states.push_back(mainState(answer));
        }
        for (int i = 19; i >= 0; i--)
            if (mainState(runner.run("UNDO")) != states[i]) valid = false;
        for (int i = 1; i <= 20; i++)
            if (mainState(runner.run("REDO")) != states[i]) valid = false;
    }
    check(valid, "undo/redo: 200 random sessions return to the exact state");
}

static void testReportNumbers() {
    bool valid = true;
    for (int i = 0; i < TYPE_COUNT; i++) {
        int id = makeId(TYPE_NAMES[i], 12);
        if (codeOf(id) != TYPE_CODES[i] + "12" || idFromCode(codeOf(id)) != id) valid = false;
    }
    check(valid && idFromCode("ls3") == makeId("Landslide", 3), "codes: every type to code and back");
    check(idFromCode("F") == -1 && idFromCode("F0") == -1 && idFromCode("12") == -1 && idFromCode("ZZ1") == -1 &&
          idFromCode("F1x") == -1 && idFromCode("") == -1 && idFromCode("F999999") == -1, "codes: rejects bad text");

    // Every leaf of the tree must have a code
    DisasterTree tree;
    int leaves = 0;
    for (const string& name : tree.traverse("PRE"))
        if (tree.find(name)->isLeaf()) {
            leaves++;
            if (makeId(name, 1) < 0) valid = false;
        }
    check(valid && leaves == TYPE_COUNT, "codes: every disaster type has one");

    CommandRunner runner;
    runner.run("ADD|Building Fire|1|3");
    runner.run("ADD|Landslide|2|3");
    string second = runner.run("ADD|Building Fire|3|3");
    check(second.find("Reported incident F2.") != string::npos, "codes: each type counts alone");
    runner.run("REQUEST|F1");
    runner.run("REQUEST|LS1");
    string edited = runner.run("UPDATE|F1|Flood|1|5|x");
    check(edited.find("F1 is now FL1") != string::npos && edited.find("\"queue\":[\"FL1\",\"LS1\"]") != string::npos &&
          runner.run("SEARCH|F1").find("\"ok\":false") != string::npos, "codes: a new type gives a new number, same place in queue");
    check(runner.run("UNDO").find("\"queue\":[\"F1\",\"LS1\"]") != string::npos, "codes: undo brings the old number back");
}

static void testCommands() {
    CommandRunner runner;
    check(runner.run("DELETE|abc").find("\"ok\":false") != string::npos, "commands: wrong report number");
    check(runner.run("").find("Unknown command") != string::npos, "commands: empty line");
    check(runner.run("ADD|Flood|1|1|say \"hi\" \\").find("say \\\"hi\\\" \\\\") != string::npos,
          "commands: special characters are escaped");
}


static void testNewStructures() {
    Timeline timeline;
    timeline.append("A", "first");
    timeline.append("B", "second");
    timeline.append("C", "third");
    timeline.movePrev();
    timeline.movePrev();
    timeline.movePrev();   // stays on the head
    bool atStart = timeline.cursorStep() == 0 && timeline.commandsToCursor().size() == 1;
    timeline.moveNext();
    check(atStart && timeline.commandsToCursor() == vector<string>{"A", "B"}, "doubly linked list: moves both ways");

    CallQueue calls;
    Call call;
    for (int i = 1; i <= CallQueue::CAPACITY; i++) {
        call.id = i;
        calls.enqueue(call);
    }
    bool fullRefused = calls.isFull() && !calls.enqueue(call);
    calls.dequeue();
    calls.dequeue();
    call.id = 7;
    calls.enqueue(call);   // wraps around to slot 0
    check(fullRefused && calls.rearSlot() == 0 && calls.peek().id == 3 && calls.size() == 5,
          "circular queue: refuses when full and wraps around");

    vector<Incident> items;
    int urgencies[] = {2, 5, 1, 5, 3, 4};
    for (int i = 0; i < 6; i++) items.push_back(makeIncident(10 + i, urgencies[i]));
    Sorter sorter;
    vector<int> expected = {11, 13, 15, 14, 10, 12};
    check(sorter.quick(items).order == expected && sorter.heap(items).order == expected &&
          sorter.insertion(items).order == expected, "quick, heap and insertion sort agree");

    HashTable table;
    table.set("Alpha", 1);
    table.set("ALPHA", 2);
    check(table.find("alpha") == 2 && table.remove("Alpha") && table.find("alpha") == -1,
          "hash table: update and remove");
}

static void testGraphAlgorithms() {
    CityGraph city;
    TreeResult prim = city.prim(), kruskal = city.kruskal();
    int places = city.getLocations().size();
    check(prim.roads.size() == (size_t)places - 1 && kruskal.roads.size() == (size_t)places - 1 &&
          (int)(prim.km * 10 + 0.5) == (int)(kruskal.km * 10 + 0.5), "prim and kruskal: same tree length");

    AllPairs pairs = city.floydWarshall();
    vector<double> fromFaizabad = city.distancesFrom(13);
    bool same = true;
    for (int j = 0; j < places; j++)
        if (pairs.distance[13][j] - fromFaizabad[j] > 0.01 || fromFaizabad[j] - pairs.distance[13][j] > 0.01) same = false;
    check(same && pairs.next[13][13] == 13, "floyd-warshall matches dijkstra");

    vector<TraceStep> steps = city.trace("DIJKSTRA", 13);
    Route route = city.dijkstra(13, city.locationsOfKind(SAFE_ZONE));
    check(!steps.empty() && steps.back().visit == route.path.back(), "trace: dijkstra ends at the same safe zone");
    check(city.trace("BFS", 13).back().visit == city.bfs(13, city.locationsOfKind(SAFE_ZONE)).path.back(),
          "trace: bfs ends at the same safe zone");

    vector<int> hops = city.hopsFrom(vector<int>{13}, 1);
    check(hops[13] == 0 && hops[10] == 1 && hops[0] == -1, "multi-source bfs: layers");

    int added = city.addPlace("Test Camp", SAFE_ZONE, 33.70, 73.10);
    int road = city.linkPlaces(added, 15);
    bool editorWorks = added == places && road >= 0 && city.linkPlaces(added, 15) == -1 &&
                       city.addPlace("test camp", AREA, 33.7, 73.1) == -1 && city.findPlace("Test Camp") == added;
    city.resetToBase();
    check(editorWorks && (int)city.getLocations().size() == places && city.findPlace("Test Camp") == -1 &&
          city.prim().roads.size() == (size_t)places - 1, "graph editor: add, link and reset");
}

static void testOperations() {
    Simulator simulator;
    simulator.loadScenario("FIRE");   // F1 Building Fire at I-10 Markaz, urgency 5
    int before = simulator.getIncidents().size();
    Result spread = simulator.spreadStep("13:30");
    check(spread.ok && simulator.getIncidents().size() > (size_t)before, "spread: fire reaches a neighbour");

    Evacuation report;
    int people = simulator.peopleAt(13);
    Result moved = simulator.evacuate(13, &report);
    int total = report.left;
    for (int count : report.people) total += count;
    check(moved.ok && total == people && simulator.peopleAt(13) == report.left &&
          !report.km.empty() && report.km.front() <= report.km.back(), "evacuation: nearest shelter first, nobody lost");
    check(!simulator.evacuate(13).ok || report.left > 0, "evacuation: cannot move the same people twice");

    int kits = simulator.baseStock(4, 0) - simulator.usedStock(4, 0);
    simulator.restock(4, 0, 15);
    check(simulator.baseStock(4, 0) - simulator.usedStock(4, 0) == kits + 15 && !simulator.restock(4, 0, 0).ok,
          "supplies: restock adds to the hash table");

    Call call;
    call.type = "Road Accident";
    call.location = 10;
    call.urgency = 3;
    for (int i = 0; i < CallQueue::CAPACITY; i++) simulator.receiveCall(call);
    bool busy = !simulator.receiveCall(call).ok;
    int incidents = simulator.getIncidents().size();
    Result answered = simulator.answerCall(true, "13:40");
    simulator.answerCall(false, "13:41");
    check(busy && answered.ok && simulator.getIncidents().size() == (size_t)incidents + 1 &&
          simulator.getCalls().size() == CallQueue::CAPACITY - 2, "calls: busy line, accept and reject");

    Tour tour = simulator.planTour(3);   // G-7 Fire Station
    check(!tour.incidents.empty() && tour.path.front() == 3, "tour: fire station visits its incidents");

    simulator.addPlace("Camp", SAFE_ZONE, 33.70, 73.10);
    simulator.loadScenario("EMPTY");
    check(simulator.getCity().getLocations().size() == 25 && simulator.getCalls().isEmpty() &&
          simulator.peopleAt(13) == people, "scenario resets every module");
}

int main() {
    testLinkedList();
    testQueueAndStack();
    testHeap();
    testAVL();
    testGraph();
    testTree();
    testUnionFindAndRepair();
    testHashTable();
    testSimulator();
    testUndoRedo();
    testReportNumbers();
    testCommands();
    testNewStructures();
    testGraphAlgorithms();
    testOperations();
    cout << "\n" << passed << " checks passed, " << failed << " failed.\n";
    return failed == 0 ? 0 : 1;
}
