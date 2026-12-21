// Simulator: spreading, evacuation, supplies, calls, graph editor and tours.
#include <string>
#include <vector>
#include "Json.h"
#include "Simulator.h"
using namespace std;

static Result success(const string& message) { return {true, message, Route()}; }
static Result failure(const string& message) { return {false, message, Route()}; }

static bool isActive(const Incident& incident) { return incident.status != RESOLVED; }

// ---- Setup ----

// People in each area, and room in each safe zone.
static int defaultPeople(int place, LocationKind kind) {
    if (kind != AREA) return 0;
    const int known[][2] = {
        {0, 1500}, {2, 2600}, {5, 1800}, {6, 3000}, {8, 2200}, {9, 2800}, {10, 1200}, {11, 2000},
        {13, 3500}, {15, 2400}, {17, 2700}, {18, 1900}, {19, 2100}, {21, 1600}, {22, 1400},
    };
    for (const auto& row : known)
        if (row[0] == place) return row[1];
    return 1000;
}

static int defaultCapacity(int place, LocationKind kind) {
    if (kind != SAFE_ZONE) return 0;
    const int known[][2] = {{1, 6000}, {12, 5000}, {16, 4000}, {23, 7000}};
    for (const auto& row : known)
        if (row[0] == place) return row[1];
    return 3000;
}

void Simulator::resetOperations() {
    people.clear();
    sheltered.clear();
    capacity.clear();
    calls.clear();
    nextCaller = 1;
    fitNewPlaces();
}

void Simulator::fitNewPlaces() {
    const vector<Location>& places = city.getLocations();
    for (int i = people.size(); i < (int)places.size(); i++) {
        people.push_back(defaultPeople(i, places[i].kind));
        sheltered.push_back(0);
        capacity.push_back(defaultCapacity(i, places[i].kind));
        for (int item = 0; item < ITEM_COUNT; item++)
            stock.set(stockKey(i, item), startingStock(places[i].kind, item));
    }
}

// First unused incident ID, starting at from.
int Simulator::freeId(int from) const {
    int id = from;
    while (index.find(id) != nullptr) id++;
    return id;
}

// ---- Spreading disasters ----

bool Simulator::spreads(const string& type) {
    return type == "Building Fire" || type == "Electrical Fire" || type == "Gas Leak" || type == "Flood";
}

// Fires and floods that no team has reached yet.
vector<int> Simulator::spreadSources() const {
    vector<int> sources;
    for (IncidentNode* node = incidents.getHead(); node != nullptr; node = node->next) {
        const Incident& incident = node->data;
        if (spreads(incident.type) && incident.urgency >= 3 &&
            (incident.status == REPORTED || incident.status == WAITING))
            sources.push_back(incident.id);
    }
    return sources;
}

// Each source reaches one neighbouring area over an open road.
// A flood also blocks the road it crossed.
Result Simulator::spreadStep(const string& time) {
    vector<int> sources = spreadSources();
    if (sources.empty()) return failure("Nothing can spread. Every fire and flood is contained or small.");

    vector<bool> busy(city.getLocations().size(), false);
    for (IncidentNode* node = incidents.getHead(); node != nullptr; node = node->next)
        if (isActive(node->data)) busy[node->data.location] = true;

    int added = 0;
    string names;
    for (int id : sources) {
        Incident source = index.find(id)->data;
        const Location& from = city.getLocations()[source.location];
        for (EdgeNode* edge = from.edges; edge != nullptr; edge = edge->next) {
            // Stations and safe zones are protected
            if (city.getRoads()[edge->roadId].blocked || busy[edge->to] ||
                city.getLocations()[edge->to].kind != AREA) continue;

            Incident next;
            next.id = freeId(600);
            next.type = source.type;
            next.location = edge->to;
            next.urgency = source.urgency - 1;
            next.details = "Spread from #" + to_string(source.id);
            next.time = time;
            addIncident(next);
            busy[edge->to] = true;
            if (source.type == "Flood") toggleRoad(edge->roadId);

            if (added > 0) names += ", ";
            names += city.getLocations()[edge->to].name;
            added++;
            break;
        }
    }
    if (added == 0) return failure("The disasters are surrounded. Nothing new caught fire or flooded.");
    return success("The disaster spread to " + names + ".");
}

// ---- Evacuation ----

// Greedy: fill the nearest safe zone first, then the next nearest.
Result Simulator::evacuate(int place, Evacuation* report) {
    if (!city.hasLocation(place)) return failure("Choose a place to evacuate.");
    if (people[place] == 0) return failure(city.getLocations()[place].name + " has nobody left to move.");

    vector<double> distance = city.distancesFrom(place);
    PriorityQueue nearest;
    for (int i = 0; i < (int)distance.size(); i++)
        if (city.getLocations()[i].kind == SAFE_ZONE && distance[i] >= 0 && sheltered[i] < capacity[i])
            nearest.insert(i, -distance[i], i);   // negative = nearest first

    Evacuation result;
    int waiting = people[place];
    while (waiting > 0 && !nearest.isEmpty()) {
        int shelter = nearest.removeHighest().value;
        int space = capacity[shelter] - sheltered[shelter];
        int moved = waiting < space ? waiting : space;
        sheltered[shelter] += moved;
        waiting -= moved;
        result.shelters.push_back(shelter);
        result.people.push_back(moved);
        result.km.push_back(distance[shelter]);
    }
    int sent = people[place] - waiting;
    people[place] = waiting;
    result.left = waiting;
    if (report != nullptr) *report = result;

    const string& name = city.getLocations()[place].name;
    if (sent == 0) return failure("No safe zone with free space can be reached from " + name + ".");
    string message = "Moved " + to_string(sent) + " people from " + name + " to " +
                     to_string(result.shelters.size()) + " safe zone" + (result.shelters.size() == 1 ? "" : "s") + ".";
    if (waiting > 0) message += " " + to_string(waiting) + " people still have no space.";
    return success(message);
}

// ---- Supplies ----

int Simulator::baseStock(int station, int item) const {
    int amount = stock.find(stockKey(station, item));
    return amount < 0 ? 0 : amount;   // -1 = not found
}

// Counted from the incidents, so it stays correct after undo and redo.
int Simulator::usedStock(int station, int item) const {
    int used = 0;
    LocationKind kind = city.getLocations()[station].kind;
    for (IncidentNode* node = incidents.getHead(); node != nullptr; node = node->next)
        if (node->data.station == station && (node->data.status == DISPATCHED || node->data.status == RESOLVED))
            used += usePerIncident(kind, item);
    return used;
}

int Simulator::stockLeft(int station, int item) const {
    int left = baseStock(station, item) - usedStock(station, item);
    return left < 0 ? 0 : left;
}

Result Simulator::restock(int station, int item, int amount) {
    if (!city.hasLocation(station) || startingStock(city.getLocations()[station].kind, item) == 0 ||
        item < 0 || item >= ITEM_COUNT)
        return failure("Choose a station and an item.");
    if (amount < 1 || amount > 100000) return failure("Amount must be from 1 to 100000.");
    stock.set(stockKey(station, item), baseStock(station, item) + amount);
    return success("Added " + to_string(amount) + " " + ITEM_NAMES[item] + " to " +
                   city.getLocations()[station].name + ".");
}

void Simulator::lowStock(LowStockList& list, int belowPercent) const {
    for (int i = 0; i < (int)city.getLocations().size(); i++) {
        for (int item = 0; item < ITEM_COUNT; item++) {
            int full = startingStock(city.getLocations()[i].kind, item);
            if (full == 0) continue;
            int left = stockLeft(i, item);
            int percent = left * 100 / full;
            if (percent < belowPercent) list.insertSorted(i, item, percent);
        }
    }
}

// ---- Emergency calls ----

Result Simulator::receiveCall(Call call) {
    TreeNode* type = disasters.find(call.type);
    if (type == nullptr || !type->isLeaf() || !city.hasLocation(call.location) ||
        call.urgency < 1 || call.urgency > 5)
        return failure("The call could not be understood.");
    if (calls.isFull())
        return failure("All " + to_string(CallQueue::CAPACITY) + " lines are busy. The caller hears a busy tone.");
    call.id = nextCaller++;
    calls.enqueue(call);
    return success("Call " + to_string(call.id) + ": " + call.type + " at " +
                   city.getLocations()[call.location].name + ".");
}

// Only the oldest call can be answered.
Result Simulator::answerCall(bool accept, const string& time) {
    if (calls.isEmpty()) return failure("No calls are waiting.");
    Call call = calls.dequeue();
    if (!accept) return success("Call " + to_string(call.id) + " was a false alarm and was closed.");

    Incident incident;
    incident.id = freeId(500);
    incident.type = call.type;
    incident.location = call.location;
    incident.urgency = call.urgency;
    incident.details = call.details;
    incident.time = time;
    Result added = addIncident(incident);
    if (!added.ok) return added;
    requestResponse(incident.id);
    return success("Call " + to_string(call.id) + " became incident #" + to_string(incident.id) +
                   " and joined the response queue.");
}

// ---- Graph editor ----

Result Simulator::addPlace(const string& name, LocationKind kind, double lat, double lng) {
    if (lat < 33.3 || lat > 34.0 || lng < 72.7 || lng > 73.5) return failure("Put the place inside Islamabad.");
    int id = city.addPlace(name, kind, lat, lng);
    if (id < 0) return failure(name.empty() ? "Give the place a name." : "A place called " + name + " already exists.");
    fitNewPlaces();
    return success("Added " + name + " to the map. Join it to a place with a road.");
}

Result Simulator::linkPlaces(int from, int to) {
    int road = city.linkPlaces(from, to);
    if (road < 0) return failure("These two places cannot get a new road. Are they already joined?");
    const Road& made = city.getRoads()[road];
    return success("Built a " + decimal(made.km) + " km road " +
                   city.getLocations()[from].name + " - " + city.getLocations()[to].name + ".");
}

// ---- Vehicle tour ----

// Nearest neighbour: always drive to the closest incident that is left.
// Fast, but not always the shortest tour.
Tour Simulator::planTour(int station) const {
    Tour tour;
    if (!city.hasLocation(station)) return tour;
    LocationKind kind = city.getLocations()[station].kind;

    vector<int> targets;
    for (IncidentNode* node = incidents.getHead(); node != nullptr; node = node->next)
        if (node->data.status != RESOLVED && node->data.status != DISPATCHED &&
            disasters.find(node->data.type)->responder == kind)
            targets.push_back(node->data.id);

    int current = station;
    tour.path.push_back(station);
    while (!targets.empty()) {
        vector<bool> isGoal(city.getLocations().size(), false);
        for (int id : targets) isGoal[index.find(id)->data.location] = true;
        Route leg = city.dijkstra(current, isGoal);
        if (!leg.found) break;

        current = leg.path.back();
        tour.path.insert(tour.path.end(), leg.path.begin() + 1, leg.path.end());
        tour.km += leg.km;
        for (int i = 0; i < (int)targets.size(); i++) {
            if (index.find(targets[i])->data.location != current) continue;
            tour.incidents.push_back(targets[i]);
            targets.erase(targets.begin() + i);
            i--;
        }
    }
    tour.unreachable = targets;
    return tour;
}
