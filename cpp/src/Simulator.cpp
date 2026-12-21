#include <string>
#include <vector>
#include "Simulator.h"
using namespace std;

static Result success(const string& message) { return {true, message, Route()}; }
static Result failure(const string& message) { return {false, message, Route()}; }
static string label(int id) { return "incident " + codeOf(id); }

// ---- Snapshots ----

Snapshot Simulator::takeSnapshot(int id) const {
    Snapshot snapshot;
    IncidentNode* node = index.find(id);
    if (node == nullptr) return snapshot;
    snapshot.exists = true;
    snapshot.incident = node->data;
    snapshot.listPosition = incidents.positionOf(id);
    snapshot.queuePosition = waiting.positionOf(id);
    return snapshot;
}

// Restores one incident in every structure.
void Simulator::applySnapshot(int id, const Snapshot& snapshot) {
    IncidentNode* node = index.find(id);
    waiting.remove(id);
    triage.remove(id);

    if (!snapshot.exists) {
        index.remove(id);
        incidents.remove(id);
        return;
    }
    if (node != nullptr) node->data = snapshot.incident;
    else index.insert(id, incidents.insertAt(snapshot.listPosition, snapshot.incident));

    if (snapshot.queuePosition >= 0) {
        waiting.insertAt(snapshot.queuePosition, id);
        triage.insert(id, snapshot.incident.urgency, snapshot.incident.ticket);
    }
}

// Turns one record into another. The report number may change too.
void Simulator::changeRecord(const Snapshot& from, const Snapshot& to) {
    if (from.exists && (!to.exists || from.incident.id != to.incident.id))
        applySnapshot(from.incident.id, Snapshot());
    if (to.exists) applySnapshot(to.incident.id, to);
}

void Simulator::saveAction(const string& description, const Snapshot& before,
                           const Snapshot& after) {
    Action action;
    action.description = description;
    action.before = before;
    action.after = after;
    undoStack.pushLimited(action);
    redoStack.clear();
}

// ---- Incidents ----

// Returns an error message, or empty text if everything is valid.
string Simulator::checkDetails(const Incident& incident) const {
    TreeNode* type = disasters.find(incident.type);
    if (type == nullptr || !type->isLeaf()) return "Choose a disaster type from the list.";
    if (!city.hasLocation(incident.location)) return "Choose a location on the map.";
    if (incident.urgency < 1 || incident.urgency > 5) return "Urgency must be from 1 to 5.";
    if (incident.details.size() > 400) return "Details are too long. Please shorten them.";
    return "";
}

// One more than the highest report of this type: F1, F2, then F3.
int Simulator::nextId(const string& type) const {
    int highest = makeId(type, 0);
    for (IncidentNode* node = incidents.getHead(); node != nullptr; node = node->next)
        if (node->data.type == type && node->data.id > highest) highest = node->data.id;
    return highest + 1;
}

Result Simulator::addIncident(Incident incident) {
    string error = checkDetails(incident);
    if (!error.empty()) return failure(error);
    incident.id = nextId(incident.type);

    Snapshot before;
    IncidentNode* node = incidents.insertAtEnd(incident);
    index.insert(incident.id, node);
    saveAction("Reported " + label(incident.id), before, takeSnapshot(incident.id));
    return Result(true, "Reported " + label(incident.id) + ".", Route(), incident.id);
}

Result Simulator::updateIncident(const Incident& changed) {
    string error = checkDetails(changed);
    if (!error.empty()) return failure(error);
    IncidentNode* node = index.find(changed.id);
    if (node == nullptr) return failure("There is no " + label(changed.id) + ".");
    if (node->data.status == DISPATCHED || node->data.status == RESOLVED)
        return failure("A team has already handled " + label(changed.id) + ", so it cannot be edited.");

    Snapshot before = takeSnapshot(changed.id);
    Snapshot after = before;
    if (changed.type != before.incident.type) after.incident.id = nextId(changed.type);
    after.incident.type = changed.type;
    after.incident.location = changed.location;
    after.incident.urgency = changed.urgency;
    after.incident.details = changed.details;
    changeRecord(before, after);

    int newId = after.incident.id;
    saveAction("Edited " + label(changed.id), before, takeSnapshot(newId));
    if (newId != changed.id) return success("Saved. Incident " + codeOf(changed.id) + " is now " + codeOf(newId) + ".");
    return success("Saved changes to " + label(newId) + ".");
}

Result Simulator::deleteIncident(int id) {
    Snapshot before = takeSnapshot(id);
    if (!before.exists) return failure("There is no " + label(id) + ".");

    waiting.remove(id);
    triage.remove(id);
    index.remove(id);
    incidents.remove(id);
    saveAction("Deleted " + label(id), before, Snapshot());
    return success("Deleted " + label(id) + ".");
}

SearchReport Simulator::search(int id) const {
    SearchReport report;
    report.node = index.find(id, &report.treePath);
    int position = incidents.positionOf(id);
    report.listSteps = position == -1 ? incidents.size() : position + 1;
    return report;
}

// ---- Response ----

Result Simulator::requestResponse(int id) {
    IncidentNode* node = index.find(id);
    if (node == nullptr) return failure("There is no " + label(id) + ".");
    if (node->data.status != REPORTED)
        return failure("Help was already requested for " + label(id) + ".");

    Snapshot before = takeSnapshot(id);
    node->data.status = WAITING;
    node->data.ticket = nextTicket++;
    waiting.enqueue(id);
    triage.insert(id, node->data.urgency, node->data.ticket);
    saveAction("Requested help for " + label(id), before, takeSnapshot(id));
    return success("Added " + label(id) + " to the response queue.");
}

// A team is busy from dispatch until its incident is resolved.
int Simulator::freeTeams(int station) const {
    int busy = 0;
    for (IncidentNode* node = incidents.getHead(); node != nullptr; node = node->next)
        if (node->data.status == DISPATCHED && node->data.station == station) busy++;
    return TEAMS_PER_STATION - busy;
}

Result Simulator::dispatchNext(bool urgentFirst) {
    if (waiting.isEmpty())
        return failure("No requests are waiting. Request help for an incident first.");

    int id = urgentFirst ? triage.highest().value : waiting.getFront()->data;
    IncidentNode* node = index.find(id);

    // Find the nearest suitable station that still has a free team
    LocationKind responder = disasters.find(node->data.type)->responder;
    vector<bool> stations = city.locationsOfKind(responder);
    for (int i = 0; i < (int)stations.size(); i++)
        if (stations[i] && freeTeams(i) == 0) stations[i] = false;

    Route route = city.dijkstra(node->data.location, stations);
    if (!route.found)
        return failure("No free team can reach " + label(id) +
                       ". Open a road or resolve another incident first.");

    // Turn the path around with a stack: station -> incident
    Stack<int> backwards;
    for (int place : route.path) backwards.push(place);
    route.path.clear();
    while (!backwards.isEmpty()) route.path.push_back(backwards.pop());

    Snapshot before = takeSnapshot(id);
    if (urgentFirst) {
        triage.removeHighest();
        waiting.remove(id);
    } else {
        waiting.dequeue();
        triage.remove(id);
    }
    node->data.status = DISPATCHED;
    node->data.station = route.path.front();

    string station = city.getLocations()[node->data.station].name;
    saveAction("Sent a team to " + label(id), before, takeSnapshot(id));
    Result result = success(station + " sent a team to " + label(id) + ".");
    result.route = route;
    return result;
}

Result Simulator::resolveIncident(int id) {
    IncidentNode* node = index.find(id);
    if (node == nullptr) return failure("There is no " + label(id) + ".");
    if (node->data.status != DISPATCHED)
        return failure("Send a team to " + label(id) + " before resolving it.");

    Snapshot before = takeSnapshot(id);
    node->data.status = RESOLVED;
    saveAction("Resolved " + label(id), before, takeSnapshot(id));
    return success("Resolved " + label(id) + ". Its team is free again.");
}

// ---- City ----

Result Simulator::toggleRoad(int roadId) {
    if (!city.hasRoad(roadId)) return failure("That road does not exist.");
    city.toggleRoad(roadId);

    const Road& road = city.getRoads()[roadId];
    const vector<Location>& locations = city.getLocations();
    Action action;
    action.roadId = roadId;
    action.description = string(road.blocked ? "Blocked" : "Opened") + " road " +
                         locations[road.from].name + " - " + locations[road.to].name;
    undoStack.pushLimited(action);
    redoStack.clear();
    return success(action.description + ".");
}

// ---- History ----

Result Simulator::undo() {
    if (undoStack.isEmpty()) return failure("There is nothing to undo.");
    Action action = undoStack.pop();
    if (action.roadId >= 0) city.toggleRoad(action.roadId);
    else changeRecord(action.after, action.before);
    redoStack.push(action);
    return success("Undone: " + action.description + ".");
}

Result Simulator::redo() {
    if (redoStack.isEmpty()) return failure("There is nothing to redo.");
    Action action = redoStack.pop();
    if (action.roadId >= 0) city.toggleRoad(action.roadId);
    else changeRecord(action.before, action.after);
    undoStack.push(action);
    return success("Redone: " + action.description + ".");
}

// ---- Scenarios ----

void Simulator::clearAll() {
    index.clear();
    incidents.clear();
    waiting.clear();
    triage.clear();
    undoStack.clear();
    redoStack.clear();
    city.openAllRoads();
    city.resetToBase();
    nextTicket = 1;
    resetOperations();
}

void Simulator::block(int from, int to) {
    const vector<Road>& roads = city.getRoads();
    for (int i = 0; i < (int)roads.size(); i++)
        if (roads[i].from == from && roads[i].to == to && !roads[i].blocked) city.toggleRoad(i);
}

void Simulator::addSample(const string& type, int location, int urgency,
                          const string& details, const string& time, bool requestHelp) {
    Incident incident;
    incident.type = type;
    incident.location = location;
    incident.urgency = urgency;
    incident.details = details;
    incident.time = time;
    int id = addIncident(incident).id;
    if (requestHelp) requestResponse(id);
}

Result Simulator::loadScenario(const string& name) {
    string message;
    if (name == "EARTHQUAKE") {
        clearAll();
        block(2, 4); block(5, 16); block(13, 19); block(0, 1);
        block(7, 8);   // NUST is cut off
        addSample("Earthquake", 2, 5, "Old building collapsed, people trapped", "09:02", true);
        addSample("Gas Leak", 9, 4, "Strong smell near the main line", "09:05", true);
        addSample("Mass Injury", 11, 5, "About 20 people hurt by falling glass", "09:07", true);
        addSample("Electrical Fire", 8, 4, "Transformer on fire", "09:11", true);
        addSample("Crowd Panic", 13, 3, "Crowd running toward the bus stop", "09:14", false);
        addSample("Missing Person", 22, 2, "Child separated from family", "09:20", false);
        message = "Earthquake scenario loaded.";
    } else if (name == "FLOOD") {
        clearAll();
        block(16, 17); block(14, 15);
        block(13, 19); block(19, 20); block(19, 24);   // Khanna Pul is cut off
        addSample("Flood", 15, 4, "Lake water is on the road", "16:30", true);
        addSample("Flood", 19, 5, "Water has reached the first floor", "16:34", true);
        addSample("Road Accident", 21, 3, "Two cars slid off the road", "16:41", true);
        addSample("Disease Outbreak", 18, 2, "Drinking water is not clean", "16:55", false);
        addSample("Landslide", 17, 3, "Mud on the hill road", "17:02", false);
        message = "Flood scenario loaded.";
    } else if (name == "FIRE") {
        clearAll();
        block(9, 13); block(6, 12);
        addSample("Crowd Panic", 6, 2, "Market is being emptied", "13:10", true);
        addSample("Building Fire", 9, 5, "Fire on the weaving floor", "13:12", true);
        addSample("Mass Injury", 9, 4, "Workers with burns and smoke injury", "13:15", true);
        addSample("Gas Leak", 13, 3, "Gas supply pipe damaged", "13:19", false);
        message = "Factory fire scenario loaded.";
    } else if (name == "EMPTY") {
        clearAll();
        message = "Started with an empty city.";
    } else {
        return failure("Unknown scenario.");
    }
    undoStack.clear();
    return success(message);
}
