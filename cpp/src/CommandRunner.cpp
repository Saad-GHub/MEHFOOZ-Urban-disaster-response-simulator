#include <string>
#include <vector>
#include "CommandRunner.h"
#include "Json.h"
#include "Sorting.h"
using namespace std;

// ---- Reading commands ----

static vector<string> split(const string& line) {
    vector<string> parts(1);
    for (char c : line) {
        if (c == '|') parts.push_back("");
        else parts.back() += c;
    }
    parts.resize(8);   // missing fields become empty text
    return parts;
}

// Returns -1 if the text is not a whole number.
static int toNumber(const string& text) {
    if (text.empty() || text.size() > 8) return -1;
    int number = 0;
    for (char c : text) {
        if (c < '0' || c > '9') return -1;
        number = number * 10 + (c - '0');
    }
    return number;
}

// Returns -1000 if the text is not a number.
static double toDecimal(const string& text) {
    if (text.empty() || text.size() > 20) return -1000;
    double number = 0, scale = 1;
    bool afterPoint = false;
    int start = text[0] == '-' ? 1 : 0;
    if (start == (int)text.size()) return -1000;
    for (int i = start; i < (int)text.size(); i++) {
        if (text[i] == '.' && !afterPoint) {
            afterPoint = true;
        } else if (text[i] >= '0' && text[i] <= '9') {
            number = number * 10 + (text[i] - '0');
            if (afterPoint) scale *= 10;
        } else {
            return -1000;
        }
    }
    return (start == 1 ? -number : number) / scale;
}

static int kindOf(const string& name) {
    const string names[] = {"area", "safe", "fire", "hospital", "police"};
    for (int i = 0; i < 5; i++)
        if (names[i] == name) return i;
    return -1;
}

// Commands that change the city. Only these go on the timeline.
static bool changesState(const string& name) {
    const string names[] = {"ADD", "UPDATE", "DELETE", "REQUEST", "DISPATCH", "RESOLVE", "ROAD", "UNDO",
                            "REDO", "SORT", "SCENARIO", "SPREAD", "EVACUATE", "RESTOCK", "CALL",
                            "ANSWER", "PLACE", "LINK"};
    for (const string& item : names)
        if (item == name) return true;
    return false;
}

// The type is at position first, then the place, urgency, details and time.
static Incident readIncident(const vector<string>& parts, int first) {
    Incident incident;
    incident.type = parts[first];
    incident.location = toNumber(parts[first + 1]);
    incident.urgency = toNumber(parts[first + 2]);
    incident.details = parts[first + 3];
    incident.time = parts[first + 4];
    return incident;
}

// ---- Writing JSON ----

// Report numbers are sent as text: ["F1","LS2"]
static string codesJson(const vector<int>& ids) {
    vector<string> codes;
    for (int id : ids) codes.push_back(quote(codeOf(id)));
    return jsonArray(codes);
}

static string routeJson(const Route& route) {
    return "{\"found\":" + boolean(route.found) + ",\"km\":" + decimal(route.km) +
           ",\"path\":" + jsonArray(route.path) + ",\"visited\":" + jsonArray(route.visited) + "}";
}

static string incidentJson(const Incident& incident) {
    return "{\"id\":" + quote(codeOf(incident.id)) + ",\"type\":" + quote(incident.type) +
           ",\"location\":" + to_string(incident.location) +
           ",\"urgency\":" + to_string(incident.urgency) +
           ",\"urgencyName\":" + quote(urgencyName(incident.urgency)) +
           ",\"details\":" + quote(incident.details) + ",\"time\":" + quote(incident.time) +
           ",\"status\":" + quote(statusName(incident.status)) +
           ",\"ticket\":" + to_string(incident.ticket) +
           ",\"station\":" + to_string(incident.station) + "}";
}

static string kindName(LocationKind kind) {
    const string names[] = {"area", "safe", "fire", "hospital", "police"};
    return names[kind];
}

static bool isStation(LocationKind kind) {
    return kind == FIRE_STATION || kind == HOSPITAL || kind == POLICE;
}

static string avlJson(AVLNode* node) {
    if (node == nullptr) return "null";
    return "{\"id\":" + quote(codeOf(node->id)) + ",\"height\":" + to_string(node->height) +
           ",\"balance\":" + to_string(AVLTree::balanceFactor(node)) +
           ",\"left\":" + avlJson(node->left) + ",\"right\":" + avlJson(node->right) + "}";
}

static string treeJson(TreeNode* node, const Simulator& simulator) {
    vector<string> children;
    for (TreeNode* child : node->children) children.push_back(treeJson(child, simulator));
    return "{\"name\":" + quote(node->name) + ",\"responder\":" + quote(kindName(node->responder)) +
           ",\"nextId\":" + quote(node->isLeaf() ? codeOf(simulator.nextId(node->name)) : "") +
           ",\"children\":" + jsonArray(children) + "}";
}

static string historyJson(const ActionStack& stack) {
    vector<string> items;
    for (StackNode<Action>* node = stack.getTop(); node != nullptr; node = node->next)
        items.push_back(quote(node->data.description));
    return jsonArray(items);
}

static string doubles(const vector<double>& values, int places = 1) {
    vector<string> texts;
    for (double value : values) texts.push_back(decimal(value, places));
    return jsonArray(texts);
}

static string treeResultJson(const TreeResult& tree) {
    return "{\"roads\":" + jsonArray(tree.roads) + ",\"km\":" + decimal(tree.km) +
           ",\"checks\":" + to_string(tree.checks) + "}";
}

static string sortJson(const string& name, const SortReport& report) {
    return "{\"name\":" + quote(name) + ",\"order\":" + codesJson(report.order) +
           ",\"comparisons\":" + to_string(report.comparisons) + ",\"swaps\":" + to_string(report.swaps) + "}";
}

static string callJson(const Call& call) {
    return "{\"id\":" + to_string(call.id) + ",\"type\":" + quote(call.type) +
           ",\"location\":" + to_string(call.location) + ",\"urgency\":" + to_string(call.urgency) +
           ",\"details\":" + quote(call.details) + ",\"time\":" + quote(call.time) + "}";
}

static string hashJson(const HashTable& table) {
    vector<string> buckets;
    for (int i = 0; i < table.bucketCount(); i++) {
        vector<int> chain;
        for (HashNode* node = table.bucket(i); node != nullptr; node = node->next) chain.push_back(node->value);
        buckets.push_back(jsonArray(chain));
    }
    return jsonArray(buckets);
}

// Everything the interface needs.
string CommandRunner::stateJson() const {
    const CityGraph& city = simulator.getCity();

    vector<string> incidents;
    for (IncidentNode* node = simulator.getIncidents().getHead(); node != nullptr; node = node->next)
        incidents.push_back(incidentJson(node->data));

    vector<int> queue;
    for (QueueNode<int>* node = simulator.getWaiting().getFront(); node != nullptr; node = node->next)
        queue.push_back(node->data);

    vector<int> heap;
    for (const HeapItem& item : simulator.getTriage().items()) heap.push_back(item.value);

    vector<string> locations;
    for (int i = 0; i < (int)city.getLocations().size(); i++) {
        const Location& location = city.getLocations()[i];
        int freeTeams = isStation(location.kind) ? simulator.freeTeams(i) : 0;
        vector<string> edges;
        for (EdgeNode* edge = location.edges; edge != nullptr; edge = edge->next)
            edges.push_back("{\"to\":" + to_string(edge->to) +
                            ",\"road\":" + to_string(edge->roadId) + "}");
        locations.push_back("{\"id\":" + to_string(i) + ",\"name\":" + quote(location.name) +
                            ",\"kind\":" + quote(kindName(location.kind)) +
                            ",\"lat\":" + decimal(location.lat, 5) + ",\"lng\":" + decimal(location.lng, 5) +
                            ",\"freeTeams\":" + to_string(freeTeams) +
                            ",\"edges\":" + jsonArray(edges) + "}");
    }

    vector<string> roads;
    for (int i = 0; i < (int)city.getRoads().size(); i++) {
        const Road& road = city.getRoads()[i];
        roads.push_back("{\"id\":" + to_string(i) + ",\"from\":" + to_string(road.from) +
                        ",\"to\":" + to_string(road.to) + ",\"km\":" + decimal(road.km) +
                        ",\"blocked\":" + boolean(road.blocked) + "}");
    }

    return "{\"incidents\":" + jsonArray(incidents) + ",\"queue\":" + codesJson(queue) +
           ",\"heap\":" + codesJson(heap) + ",\"locations\":" + jsonArray(locations) +
           ",\"roads\":" + jsonArray(roads) + ",\"cutOff\":" + jsonArray(city.cutOffLocations()) +
           ",\"undo\":" + historyJson(simulator.getUndoStack()) +
           ",\"redo\":" + historyJson(simulator.getRedoStack()) +
           ",\"avl\":" + avlJson(simulator.getIndex().getRoot()) +
           ",\"tree\":" + treeJson(simulator.getDisasters().getRoot(), simulator) +
           ",\"hash\":" + hashJson(city.getPlaceIndex()) +
           ",\"operations\":" + operationsJson() + "}";
}

string CommandRunner::operationsJson() const {
    const CityGraph& city = simulator.getCity();
    int count = city.getLocations().size();

    vector<int> people, sheltered, capacity;
    for (int i = 0; i < count; i++) {
        people.push_back(simulator.peopleAt(i));
        sheltered.push_back(simulator.shelteredAt(i));
        capacity.push_back(simulator.capacityOf(i));
    }

    vector<string> stations;
    for (int i = 0; i < count; i++) {
        if (!isStation(city.getLocations()[i].kind)) continue;
        vector<string> items;
        for (int item = 0; item < ITEM_COUNT; item++) {
            int full = startingStock(city.getLocations()[i].kind, item);
            if (full == 0) continue;
            items.push_back("{\"item\":" + to_string(item) + ",\"name\":" + quote(ITEM_NAMES[item]) +
                            ",\"left\":" + to_string(simulator.stockLeft(i, item)) +
                            ",\"full\":" + to_string(full) + ",\"use\":" +
                            to_string(usePerIncident(city.getLocations()[i].kind, item)) + "}");
        }
        stations.push_back("{\"place\":" + to_string(i) + ",\"items\":" + jsonArray(items) + "}");
    }

    LowStockList low;
    simulator.lowStock(low, 30);
    vector<string> lowItems;
    for (LowStockNode* node = low.getHead(); node != nullptr; node = node->next)
        lowItems.push_back("{\"place\":" + to_string(node->station) + ",\"item\":" + to_string(node->item) +
                           ",\"percent\":" + to_string(node->percent) + "}");

    const CallQueue& calls = simulator.getCalls();
    vector<string> slots, waiting;
    for (int i = 0; i < CallQueue::CAPACITY; i++)
        slots.push_back(calls.isUsed(i) ? callJson(calls.slot(i)) : "null");
    for (int i = 0; i < calls.size(); i++)
        waiting.push_back(callJson(calls.slot((calls.frontSlot() + i) % CallQueue::CAPACITY)));

    vector<int> sourcePlaces;
    for (int id : simulator.spreadSources())
        sourcePlaces.push_back(simulator.getIndex().find(id)->data.location);

    vector<string> events;
    for (TimelineNode* node = timeline.getHead(); node != nullptr; node = node->next)
        events.push_back(quote(node->description));

    return "{\"people\":" + jsonArray(people) + ",\"sheltered\":" + jsonArray(sheltered) +
           ",\"capacity\":" + jsonArray(capacity) + ",\"stations\":" + jsonArray(stations) +
           ",\"lowStock\":" + jsonArray(lowItems) +
           ",\"calls\":{\"slots\":" + jsonArray(slots) + ",\"waiting\":" + jsonArray(waiting) +
           ",\"front\":" + to_string(calls.frontSlot()) + ",\"rear\":" + to_string(calls.rearSlot()) +
           ",\"capacity\":" + to_string(CallQueue::CAPACITY) + "}" +
           ",\"threat\":" + jsonArray(city.hopsFrom(sourcePlaces, 3)) +
           ",\"spreading\":" + codesJson(simulator.spreadSources()) +
           ",\"basePlaces\":" + to_string(city.getBasePlaces()) +
           ",\"timeline\":{\"events\":" + jsonArray(events) + ",\"cursor\":" + to_string(timeline.cursorStep()) + "}}";
}

// ---- Commands ----

string CommandRunner::run(const string& line) {
    vector<string> parts = split(line);
    const string& name = parts[0];
    const CityGraph& city = simulator.getCity();
    Result result = {true, "", Route()};
    string data = "null";

    if (name == "STATE") {
        // the state is added to every answer
    } else if (name == "ADD") {
        result = simulator.addIncident(readIncident(parts, 1));
    } else if (name == "UPDATE") {
        Incident changed = readIncident(parts, 2);
        changed.id = idFromCode(parts[1]);
        result = simulator.updateIncident(changed);
    } else if (name == "DELETE") {
        result = simulator.deleteIncident(idFromCode(parts[1]));
    } else if (name == "REQUEST") {
        result = simulator.requestResponse(idFromCode(parts[1]));
    } else if (name == "DISPATCH") {
        result = simulator.dispatchNext(parts[1] == "URGENT");
        if (result.ok) data = routeJson(result.route);
    } else if (name == "RESOLVE") {
        result = simulator.resolveIncident(idFromCode(parts[1]));
    } else if (name == "ROAD") {
        result = simulator.toggleRoad(toNumber(parts[1]));
    } else if (name == "UNDO") {
        result = simulator.undo();
    } else if (name == "REDO") {
        result = simulator.redo();
    } else if (name == "SORT") {
        simulator.sortIncidents(parts[1]);
        result.message = "Linked list sorted by " + string(parts[1] == "id" ? "ID" : parts[1]) + ".";
    } else if (name == "SCENARIO") {
        result = simulator.loadScenario(parts[1]);
    } else if (name == "SEARCH") {
        SearchReport report = simulator.search(idFromCode(parts[1]));
        result.ok = report.node != nullptr;
        result.message = result.ok ? "Found." : "No incident has that ID.";
        data = "{\"listSteps\":" + to_string(report.listSteps) +
               ",\"treePath\":" + codesJson(report.treePath) + "}";
    } else if (name == "ROUTE") {
        int start = toNumber(parts[2]);
        if (city.hasLocation(start)) {
            vector<bool> safeZones = city.locationsOfKind(SAFE_ZONE);
            if (parts[1] == "BFS") data = routeJson(city.bfs(start, safeZones));
            else if (parts[1] == "DFS") data = routeJson(city.dfs(start, safeZones));
            else data = routeJson(city.dijkstra(start, safeZones));
        } else {
            result = {false, "Choose a starting location.", Route()};
        }
    } else if (name == "PATHS") {
        const int MAX_ROADS = 6, SHOWN = 8;
        int start = toNumber(parts[1]);
        if (city.hasLocation(start)) {
            vector<Route> routes = city.allPaths(start, MAX_ROADS);
            vector<string> items;
            for (int i = 0; i < (int)routes.size() && i < SHOWN; i++)
                items.push_back(routeJson(routes[i]));
            data = "{\"total\":" + to_string(routes.size()) + ",\"routes\":" + jsonArray(items) + "}";
        } else {
            result = {false, "Choose a starting location.", Route()};
        }
    } else if (name == "REPAIR") {
        RepairPlan plan = city.repairPlan();
        data = "{\"roads\":" + jsonArray(plan.roads) + ",\"km\":" + decimal(plan.km) +
               ",\"partsBefore\":" + to_string(plan.partsBefore) +
               ",\"group\":" + jsonArray(plan.group) + "}";
    } else if (name == "FIND") {
        int steps = 0;
        int place = city.findPlace(parts[1], &steps);
        result.ok = place >= 0;
        result.message = result.ok ? "Found." : "No place has that name.";
        data = "{\"place\":" + to_string(place) + ",\"bucket\":" +
               to_string(HashTable::bucketOf(HashTable::lowerCase(parts[1]))) +
               ",\"steps\":" + to_string(steps) + "}";
    } else if (name == "SPREAD") {
        result = simulator.spreadStep(parts[1]);
    } else if (name == "EVACUATE") {
        Evacuation report;
        result = simulator.evacuate(toNumber(parts[1]), &report);
        vector<string> moves;
        for (int i = 0; i < (int)report.shelters.size(); i++)
            moves.push_back("{\"shelter\":" + to_string(report.shelters[i]) + ",\"people\":" +
                            to_string(report.people[i]) + ",\"km\":" + decimal(report.km[i]) + "}");
        data = "{\"moves\":" + jsonArray(moves) + ",\"left\":" + to_string(report.left) + "}";
    } else if (name == "RESTOCK") {
        result = simulator.restock(toNumber(parts[1]), toNumber(parts[2]), toNumber(parts[3]));
    } else if (name == "CALL") {
        Call call;
        call.type = parts[1];
        call.location = toNumber(parts[2]);
        call.urgency = toNumber(parts[3]);
        call.details = parts[4];
        call.time = parts[5];
        result = simulator.receiveCall(call);
    } else if (name == "ANSWER") {
        result = simulator.answerCall(parts[1] == "ACCEPT", parts[2]);
    } else if (name == "PLACE") {
        int kind = kindOf(parts[2]);
        if (kind < 0) result = {false, "Choose what kind of place it is.", Route()};
        else result = simulator.addPlace(parts[1], (LocationKind)kind, toDecimal(parts[3]), toDecimal(parts[4]));
    } else if (name == "LINK") {
        result = simulator.linkPlaces(toNumber(parts[1]), toNumber(parts[2]));
    } else if (name == "REPLAY") {
        if (parts[1] == "FIRST") timeline.moveFirst();
        else if (parts[1] == "PREV") timeline.movePrev();
        else if (parts[1] == "NEXT") timeline.moveNext();
        else timeline.moveLast();
        vector<string> commands;
        for (const string& command : timeline.commandsToCursor()) commands.push_back(quote(command));
        data = "{\"cursor\":" + to_string(timeline.cursorStep()) + ",\"total\":" + to_string(timeline.size()) +
               ",\"commands\":" + jsonArray(commands) + "}";
    } else if (name == "TRACE") {
        int start = toNumber(parts[2]);
        if (city.hasLocation(start)) {
            vector<string> steps;
            for (const TraceStep& step : city.trace(parts[1], start))
                steps.push_back("{\"visit\":" + to_string(step.visit) + ",\"frontier\":" + jsonArray(step.frontier) +
                                ",\"distance\":" + doubles(step.distance) + "}");
            data = jsonArray(steps);
        } else {
            result = {false, "Choose a starting location.", Route()};
        }
    } else if (name == "MST") {
        data = "{\"prim\":" + treeResultJson(city.prim()) + ",\"kruskal\":" + treeResultJson(city.kruskal()) + "}";
    } else if (name == "ALLPAIRS") {
        AllPairs answer = city.floydWarshall();
        vector<string> distance, next;
        for (int i = 0; i < (int)answer.distance.size(); i++) {
            distance.push_back(doubles(answer.distance[i]));
            next.push_back(jsonArray(answer.next[i]));
        }
        data = "{\"distance\":" + jsonArray(distance) + ",\"next\":" + jsonArray(next) + "}";
    } else if (name == "RANK") {
        vector<Incident> items;
        for (IncidentNode* node = simulator.getIncidents().getHead(); node != nullptr; node = node->next)
            items.push_back(node->data);
        Sorter sorter;
        data = jsonArray(vector<string>{sortJson("Quick sort", sorter.quick(items)),
                                        sortJson("Heap sort", sorter.heap(items)),
                                        sortJson("Insertion sort", sorter.insertion(items))});
    } else if (name == "TOUR") {
        Tour tour = simulator.planTour(toNumber(parts[1]));
        result.ok = !tour.incidents.empty();
        result.message = result.ok ? "Tour planned." : "This station has no incidents it can reach.";
        data = "{\"incidents\":" + codesJson(tour.incidents) + ",\"path\":" + jsonArray(tour.path) +
               ",\"km\":" + decimal(tour.km) + ",\"unreachable\":" + codesJson(tour.unreachable) + "}";
    } else if (name == "TRAVERSE") {
        vector<string> names;
        for (const string& node : simulator.getDisasters().traverse(parts[1]))
            names.push_back(quote(node));
        data = jsonArray(names);
    } else {
        result = {false, "Unknown command.", Route()};
    }

    if (result.ok && changesState(name)) {
        if (name == "SCENARIO") timeline.clear();
        timeline.append(line, result.message.empty() ? line : result.message);
    }

    return "{\"ok\":" + boolean(result.ok) + ",\"message\":" + quote(result.message) +
           ",\"data\":" + data + ",\"state\":" + stateJson() + "}";
}
